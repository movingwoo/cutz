import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { pathToFileURL } from "node:url"
import { buildSync } from "esbuild"
import { coreName } from "../src/host/test-installer.ts"
import { isId, validateManifest } from "../src/packages/format.ts"

export const definitions = [
  {
    id: "cutz-module",
    kind: "template",
    name: "Cutz 모듈",
    description: "추가할 때 지정한 모듈을 열어 실행합니다.",
    color: 0x00bc6eff,
    glyph: 59770,
  },
  {
    id: "cutz-inventory",
    kind: "helper",
    name: "Cutz 목록 확인",
    description: "단축어 이름을 대조해 Cutz 항목만 기기 안에서 확인합니다.",
    color: 0x4285f4ff,
    glyph: 59511,
  },
  {
    id: "cutz-manager",
    kind: "launcher",
    name: "Cutz Manager",
    description: "Scriptable에서 Cutz 관리 화면을 엽니다.",
    color: 0x4285f4ff,
    glyph: 59511,
  },
] as const
export type Definition = (typeof definitions)[number]
const hash = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex")

let installer: string | undefined
function inlineInstaller() {
  return (installer ??= buildSync({
    entryPoints: ["src/host/test-installer.ts"],
    bundle: true,
    write: false,
    platform: "neutral",
    format: "iife",
    target: "es2020",
    globalName: "CutzInstall",
    minify: true,
    legalComments: "none",
    footer: { js: "await CutzInstall.install()\nScript.complete()" },
  }).outputFiles[0].text)
}

type ModuleShortcut = { id: string; name: string }

export function workflow(entry: Definition, dev: boolean, module?: ModuleShortcut) {
  const actions: object[] = []
  function add(action: string, params: Record<string, unknown> = {}) {
    const hex = hash(entry.id + "/" + actions.length)
    const UUID =
      `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`.toUpperCase()
    actions.push({
      WFWorkflowActionIdentifier: action.startsWith("dk.simonbs.") ? action : "is.workflow.actions." + action,
      WFWorkflowActionParameters: { UUID, ...params },
    })
    return { Type: "ActionOutput", OutputUUID: UUID }
  }
  const variable = (Value: object) => ({ WFSerializationType: "WFTextTokenAttachment", Value })
  const text = (output: object, suffix = "", prefix = "") => ({
    WFSerializationType: "WFTextTokenString",
    Value: { string: prefix + "\uFFFC" + suffix, attachmentsByRange: { [`{${prefix.length}, 1}`]: output } },
  })
  const target = "scriptable:///run/" + encodeURIComponent(dev ? coreName : "Cutz")
  const questions: object[] = []
  if (entry.kind === "helper") {
    const list = add("getmyworkflows")
    const names = add("getitemname", { WFInput: variable(list) })
    const lines = add("text.combine", { text: variable(names), WFTextSeparator: "New Lines" })
    const match = add("text.match", {
      text: text(lines),
      WFMatchTextPattern: text({ Type: "ExtensionInput" }, ")$", "(?m)^(?:"),
      WFMatchTextCaseSensitive: true,
    })
    add("text.combine", { text: variable(match), WFTextSeparator: "New Lines" })
  } else if (entry.kind === "template") {
    // 모듈별 서명본은 이름과 ID를 미리 넣는다. 공통 서명본에서만 다음 절차를 사용한다.
    // 모듈별 값은 iOS의 가져오기 질문으로 채운다. 배포한 서명 파일은 수정하지 않는다.
    if (!module)
      questions.push({
        Category: "Parameter",
        ActionIndex: 0,
        ParameterKey: "WFTextActionText",
        Text: "Cutz Manager에서 복사한 모듈 ID를 붙여넣으세요. 단축어 이름은 모듈 이름으로 지정하세요.",
        DefaultValue: "",
      })
    const input = add("gettext", { WFTextActionText: module?.id ?? "" })
    const id = add("text.match", {
      text: text(input),
      WFMatchTextPattern: "\\A[a-z][a-z0-9]*(?:-[a-z0-9]+)*\\z",
      WFMatchTextCaseSensitive: true,
    })
    add("openurl", { WFInput: text(id, "", target + "?cutz=") })
  } else {
    if (dev) {
      add("dk.simonbs.Scriptable.RunScriptInlineIntent", {
        script: {
          WFSerializationType: "WFTextTokenString",
          Value: { string: inlineInstaller(), attachmentsByRange: {} },
        },
        runInApp: true,
        ShowWhenRun: false,
      })
    }
    add("openurl", { WFInput: target })
  }
  return {
    ...(entry.kind === "template" && !module ? {} : { WFWorkflowName: module?.name ?? entry.name }),
    WFWorkflowIcon: { WFWorkflowIconGlyphNumber: entry.glyph, WFWorkflowIconStartColor: entry.color },
    WFWorkflowActions: actions,
    WFWorkflowTypes: [],
    WFWorkflowInputContentItemClasses: entry.kind === "helper" ? ["WFStringContentItem"] : [],
    WFWorkflowMinimumClientVersion: 900,
    WFWorkflowMinimumClientVersionString: "900",
    WFWorkflowClientVersion: "1203.3.2",
    WFWorkflowImportQuestions: questions,
  }
}

const folder = (dev: boolean) => "shortcuts/signed/" + (dev ? "dev" : "release")
type RecordEntry = { source: string; sha256: string }

export const moduleNamePrefix = "Cutz "

export function validateModuleName(name: string) {
  const title = name.slice(moduleNamePrefix.length)
  const repeated = title === moduleNamePrefix.trim() || title.startsWith(moduleNamePrefix)
  if (!name.startsWith(moduleNamePrefix) || !title || title !== title.trim() || repeated)
    throw Error("모듈 이름은 ‘Cutz 기능 이름’ 형식으로 지정하고 Cutz 접두사는 한 번만 붙이세요.")
  if (/[\\/:\x00-\x1f]/.test(name) || name.length > 80)
    throw Error("단축어 이름의 길이와 사용할 수 없는 문자를 확인하세요.")
}

export function moduleWorkflow(module: ModuleShortcut, dev: boolean) {
  if (!isId(module.id)) throw Error("단축어의 모듈 ID를 확인하세요.")
  validateModuleName(module.name)
  return workflow(definitions.find((d) => d.kind === "template")!, dev, module)
}

async function verifiedFile(base: string, entry: ModuleShortcut, source: string, record?: RecordEntry) {
  const data = await readFile(join(base, entry.id + ".shortcut"))
  if (record?.source !== hash(source) || record.sha256 !== hash(data) || data.subarray(0, 4).toString() !== "AEA1")
    throw Error(entry.name + " 서명 파일이 원본과 다릅니다. shortcuts:sign 명령을 확인하세요.")
  return data
}

export async function signedModuleFile(module: ModuleShortcut, dev: boolean) {
  const source = JSON.stringify(moduleWorkflow(module, dev))
  const base = join(folder(dev), "modules")
  const record = JSON.parse(await readFile(join(base, module.id + ".json"), "utf8"))
  return verifiedFile(base, module, source, record)
}

export function managerWorkflow(dev: boolean) {
  return workflow(definitions.find((def) => def.id === "cutz-manager")!, dev)
}
export async function signedManager(dev: boolean) {
  const base = folder(dev)
  const entry = definitions.find((def) => def.id === "cutz-manager")!
  const records = JSON.parse(await readFile(join(base, "index.json"), "utf8"))
  return verifiedFile(base, entry, JSON.stringify(managerWorkflow(dev)), records[entry.id])
}
export async function signedFiles(dev: boolean) {
  const base = folder(dev)
  const index: Record<string, RecordEntry> = JSON.parse(await readFile(join(base, "index.json"), "utf8"))
  return Promise.all(
    definitions
      .filter((def) => def.kind !== "template")
      .map(async (def) => {
        const data = await verifiedFile(base, def, JSON.stringify(workflow(def, dev)), index[def.id])
        return { def, data, sha256: index[def.id].sha256 }
      }),
  )
}

// Apple 검증은 명시적인 서명 명령에서만 실행한다. 일반 빌드는 로컬 서명본을 재사용한다.
async function signShortcuts(dev: boolean, module?: ModuleShortcut, managerOnly = false) {
  const base = module ? join(folder(dev), "modules") : folder(dev)
  const entries = module
    ? [{ id: module.id, name: module.name, workflow: moduleWorkflow(module, dev) }]
    : definitions
        .filter((def) => (managerOnly ? def.id === "cutz-manager" : def.kind !== "template"))
        .map((def) => ({ ...def, workflow: workflow(def, dev) }))
  await mkdir(base, { recursive: true })
  const recordPath = join(base, module ? module.id + ".json" : "index.json")
  const saved = JSON.parse(
    await readFile(recordPath, "utf8").catch((error) => {
      if (error.code !== "ENOENT") throw error
      return "{}"
    }),
  )
  const prior: Record<string, RecordEntry> = module ? { [module.id]: saved } : saved
  const index: Record<string, RecordEntry> = module ? {} : { ...prior }
  const dir = await mkdtemp(join(tmpdir(), "cutz-sign-"))
  const staged = new Map<string, Buffer>()
  try {
    await mkdir(join(dir, "signed"))
    for (const entry of entries) {
      const json = JSON.stringify(entry.workflow)
      const source = hash(json)
      const input = join(dir, entry.name + ".shortcut")
      const output = join(dir, "signed", entry.id + ".shortcut")
      const target = join(base, entry.id + ".shortcut")
      if (prior[entry.id]?.source === source) {
        const file = await readFile(target).catch(() => undefined)
        if (file?.subarray(0, 4).toString() === "AEA1" && hash(file) === prior[entry.id].sha256) {
          index[entry.id] = prior[entry.id]
          console.log(entry.name, "기존 서명본 유지")
          continue
        }
      }
      if (!dev && "kind" in entry && JSON.stringify(workflow(entry, true)) === json) {
        const cached = (await signedFiles(true)).find((i) => i.def.id === entry.id)!
        await writeFile(output, cached.data)
      } else {
        execFileSync("plutil", ["-convert", "binary1", "-o", input, "--", "-"], { input: json })
        execFileSync("shortcuts", ["sign", "--mode", "anyone", "--input", input, "--output", output], {
          timeout: 60000,
          stdio: "inherit",
        })
      }
      const data = await readFile(output)
      if (data.subarray(0, 4).toString() !== "AEA1") throw Error(entry.name + " 서명 실패")
      staged.set(target, data)
      index[entry.id] = { source, sha256: hash(data) }
      console.log(entry.name, data.length, data.subarray(0, 4).toString())
    }
    if (!staged.size) return
    for (const [target, data] of staged) await writeFile(target, data)
    await writeFile(recordPath, JSON.stringify(module ? index[module.id] : index, null, 2) + "\n")
    if (module) await signedModuleFile(module, dev)
    else if (managerOnly) await signedManager(dev)
    else await signedFiles(dev)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2).filter((arg) => arg !== "--release")
  const dev = !process.argv.includes("--release")
  if (args.length === 1 && args[0] === "--manager") await signShortcuts(dev, undefined, true)
  else if (!args.length) await signShortcuts(dev)
  else {
    const [flag, id] = args
    if (flag !== "--module" || args.length !== 2 || !isId(id))
      throw Error("npm run shortcuts:sign -- --module <id> [--release]")
    const { devICloudURL, iCloudURL, shortcutVersion, ...manifest } = JSON.parse(
      await readFile(join("src/automations", id, "manifest.json"), "utf8"),
    )
    validateManifest(manifest)
    if (manifest.id !== id) throw Error("모듈 ID와 폴더 이름을 확인하세요.")
    await signShortcuts(dev, manifest)
  }
}
