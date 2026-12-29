import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { pathToFileURL } from "node:url"
import { buildSync } from "esbuild"
import { coreName } from "../src/bootstrap/test-installer.ts"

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
  return installer ??= buildSync({
    entryPoints: ["src/bootstrap/test-installer.ts"],
    bundle: true,
    write: false,
    platform: "neutral",
    format: "iife",
    target: "es2020",
    globalName: "CutzInstall",
    minify: true,
    legalComments: "none",
    footer: { js: "await CutzInstall.install()\nScript.complete()" },
  }).outputFiles[0].text
}

export function workflow(entry: Definition, dev: boolean) {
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
    // 모듈별 값은 iOS의 가져오기 질문으로 채운다. 배포한 서명 파일은 수정하지 않는다.
    questions.push({
      Category: "Parameter",
      ActionIndex: 0,
      ParameterKey: "WFTextActionText",
      Text: "Cutz Manager에서 복사한 모듈 ID를 붙여넣으세요. 단축어 이름은 모듈 이름으로 지정하세요.",
      DefaultValue: "",
    })
    const input = add("gettext", { WFTextActionText: "" })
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
    ...(entry.kind === "template" ? {} : { WFWorkflowName: entry.name }),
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

export async function signedFiles(dev: boolean) {
  const base = folder(dev)
  const index: Record<string, RecordEntry> = JSON.parse(await readFile(join(base, "index.json"), "utf8"))
  return Promise.all(
    definitions.map(async (def) => {
      const data = await readFile(join(base, def.id + ".shortcut"))
      if (
        index[def.id]?.source !== hash(JSON.stringify(workflow(def, dev))) ||
        index[def.id].sha256 !== hash(data) ||
        data.subarray(0, 4).toString() !== "AEA1"
      )
        throw Error(def.name + " 서명 파일이 원본과 다릅니다. shortcuts:sign 명령을 확인하세요.")
      return { def, data, sha256: index[def.id].sha256 }
    })
  )
}

// Apple 검증은 명시적인 서명 명령에서만 실행한다. 일반 빌드는 로컬 서명본을 재사용한다.
async function signShortcuts(dev: boolean) {
  const base = folder(dev)
  await mkdir(base, { recursive: true })
  const dir = await mkdtemp(join(tmpdir(), "cutz-sign-"))
  const index: Record<string, RecordEntry> = {}
  const prior: Record<string, RecordEntry> = JSON.parse(
    await readFile(join(base, "index.json"), "utf8").catch(() => "{}")
  )
  const staged = new Map<string, Buffer>()
  try {
    for (const entry of definitions) {
      const json = JSON.stringify(workflow(entry, dev))
      const source = hash(json)
      const input = join(dir, entry.name + ".shortcut")
      const output = join(dir, entry.id + ".shortcut")
      const target = join(base, entry.id + ".shortcut")
      if (prior[entry.id]?.source === source) {
        const file = await readFile(target).catch(() => undefined)
        if (file?.subarray(0, 4).toString() === "AEA1" && hash(file) === prior[entry.id].sha256) {
          index[entry.id] = prior[entry.id]
          console.log(entry.name, "기존 서명본 유지")
          continue
        }
      }
      if (!dev && JSON.stringify(workflow(entry, true)) === json) {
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
    for (const [target, data] of staged) await writeFile(target, data)
    await writeFile(join(base, "index.json"), JSON.stringify(index, null, 2) + "\n")
    await signedFiles(dev)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await signShortcuts(!process.argv.includes("--release"))
