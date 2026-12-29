import { build } from "esbuild"
import { createHash, createPublicKey, generateKeyPairSync, sign, verify, type KeyObject } from "node:crypto"
import { readFile, writeFile, mkdir, readdir, access } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import { runInNewContext } from "node:vm"
import type { ModuleInfo, Registry } from "../src/core/contracts.ts"
import { compatible, compare, isId, validCloudLink, validateManifest, validateModule, validateRegistry, version } from "../src/core/validation.ts"
import { verifyFile } from "../src/core/crypto.ts"
import { verifier } from "../src/bootstrap/signature.ts"
import { signedFiles, validateModuleName } from "./shortcuts.ts"

export const readJSON = async (path: string) => JSON.parse(await readFile(path, "utf8"))
export const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n"

export function publicBase64(key: KeyObject) {
  const jwk = createPublicKey(key).export({ format: "jwk" })
  if (jwk.crv !== "Ed25519" || !jwk.x) throw Error("Ed25519 키가 필요합니다.")
  return Buffer.from(jwk.x, "base64url").toString("base64")
}

export function temporaryKey() {
  return generateKeyPairSync("ed25519").privateKey
}

async function bundle(entry: string, member: "main" | "run", manifest?: object) {
  const result = await build({
    // Scriptable에는 점검 스크립트와 같은 일반 객체를 넘긴다. 번들 내부 선언은 파일 안에 가둔다.
    stdin: {
      contents: `import { ${member} } from ${JSON.stringify(resolve(entry))}; module.exports = { ${member} }`,
      resolveDir: process.cwd(),
      sourcefile: "scriptable.cjs",
    },
    outfile: "bundle.js",
    // 단축어 링크는 서명한 목록에만 둔다. 링크를 바꿔도 모듈 JS는 바뀌지 않는다.
    plugins: manifest ? [{
      name: "module-manifest",
      setup(builder) {
        builder.onLoad({ filter: /[/\\]manifest\.json$/ }, ({ path }) => {
          if (path === resolve(dirname(entry), "manifest.json"))
            return { contents: JSON.stringify(manifest), loader: "json" }
          return undefined
        })
      },
    }] : [],
    bundle: true,
    write: false,
    platform: "neutral",
    format: "cjs",
    banner: { js: "(() => {" },
    footer: { js: "})();" },
    target: "es2020",
    minify: true,
    legalComments: "none",
  })
  const file = result.outputFiles[0]
  const mod = { exports: {} as Record<string, unknown> }
  runInNewContext(file.text, { module: mod, exports: mod.exports }, { timeout: 3000 })
  if (typeof Object.getOwnPropertyDescriptor(mod.exports, member)?.value !== "function") {
    throw Error(`${entry}의 module.exports에 ${member} 함수가 필요합니다.`)
  }
  return file.contents
}

export const DEV_VERSION = "0.0.1"

const defaultModuleRoot = "src/automations"

// 개발용 Cutz Core와 배포용 Cutz는 실행 URL이 다르다. 다른 환경의 링크를 대신 쓰지 않는다.
function shortcutLink(source: { devICloudURL?: unknown; iCloudURL?: unknown }, dev: boolean) {
  const { devICloudURL, iCloudURL } = source
  for (const url of [devICloudURL, iCloudURL]) {
    if (url !== undefined && !validCloudLink(url)) throw Error("iCloud 단축어 링크 형식을 확인하세요.")
  }
  const selected = dev ? devICloudURL : iCloudURL
  return validCloudLink(selected) ? { iCloudURL: selected } : {}
}

export type BuildPlan = { dir: string; key?: KeyObject; moduleRoot?: string } & (
  | { mode?: "release" }
  | { mode: "development" }
  | { mode: "modules"; base: Registry; baseHash: string; revision: number; select?: { id: string; previous: ModuleInfo[] } }
  | { mode: "fixture"; version: string; revision: number; moduleRoot: string }
)

export async function compileModule(
  id: string,
  options: { version?: string; moduleRoot?: string; development?: boolean } = {}
) {
  if (!isId(id) || ["manager", "cutz-module", "cutz-inventory", "cutz-manager"].includes(id))
    throw Error("유효한 모듈 ID가 필요합니다.")
  const dir = join(options.moduleRoot ?? defaultModuleRoot, id)
  const { devICloudURL, iCloudURL, ...manifest } = await readJSON(join(dir, "manifest.json"))
  const link = shortcutLink({ devICloudURL, iCloudURL }, !!options.development)
  if (devICloudURL && devICloudURL.toLowerCase() === iCloudURL?.toLowerCase())
    throw Error("모듈의 개발용 링크와 배포용 링크를 구분하세요.")
  validateManifest(manifest)
  if (manifest.id !== id) throw Error(`모듈 ID 확인 필요 · ${id}`)
  // 배포할 소스에서만 이름을 검사해 이전 설치 기록과 호환성 시험 자료를 계속 읽을 수 있게 한다.
  if (resolve(dir) === resolve(defaultModuleRoot, id)) validateModuleName(manifest.name)
  await Promise.all(["README.md", "index.test.ts"].map((f) => access(join(dir, f))))
  const code = await bundle(join(dir, "index.ts"), "run", manifest)
  const version = options.version ?? manifest.version
  const config = await readJSON("release.json")
  const changes = "changes" in manifest ? manifest.changes : config.changes[id] ?? manifest.description
  const item = {
    ...manifest,
    ...link,
    version,
    asset: `${id}-${version}.js`,
    bytes: code.length,
    sha256: createHash("sha256").update(code).digest("hex"),
    changes,
  }
  validateModule(item)
  return { item, code }
}

export function signedBytes(bytes: Uint8Array, key: KeyObject) {
  const sig = sign(null, bytes, key)
  const check = verifier(Buffer.from(publicBase64(key), "base64"))
  if (!verify(null, bytes, createPublicKey(key), sig) || !check(bytes, sig)) throw Error("서명 확인 실패")
  return sig
}

export async function makeRelease(plan: BuildPlan) {
  const config = await readJSON("release.json")
  const pkg = await readJSON("package.json")
  if (!version(config.manager.version) || !version(pkg.version)) throw Error("버전 형식을 확인하세요.")
  const dev = plan.mode === "development" || plan.mode === "modules"
  const override = dev ? DEV_VERSION : plan.mode === "fixture" ? plan.version : undefined
  const revision = plan.mode === "modules" || plan.mode === "fixture" ? plan.revision : dev ? 1 : config.revision
  const tag = "v" + (override ?? pkg.version)
  await mkdir(plan.dir, { recursive: true })
  async function buildManager() {
    const version = override ?? config.manager.version
    const asset = `manager-${version}.js`
    const code = await bundle("src/manager/index.ts", "main")
    await writeFile(join(plan.dir, asset), code)
    return {
      ...config.manager, version, asset, bytes: code.length,
      ...(dev ? { githubUpdates: 1 as const } : {}),
      sha256: createHash("sha256").update(code).digest("hex"),
    }
  }
  const manager = plan.mode === "modules" ? plan.base.manager : await buildManager()
  const data: Registry = { schema: 1, revision, tag, manager, modules: [] }
  const select = plan.mode === "modules" ? plan.select : undefined
  if (plan.mode === undefined || plan.mode === "release") {
    // 정식 Release는 Manager와 공통 단축어만 담는다. 모듈은 각각 따로 서명한다.
    data.moduleFeed = 1
  } else {
    const moduleRoot = plan.moduleRoot ?? defaultModuleRoot
    const ids = select ? [select.id] : (await readdir(moduleRoot, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith("."))
      .map((entry) => entry.name)
    if (select) data.modules = select.previous.filter((m) => m.id !== select.id)
    for (const id of ids) {
      const { item, code } = await compileModule(id, { version: override, moduleRoot, development: dev })
      if (dev) {
        // 원본의 버전과 API 조건을 먼저 확인한 다음 개발 목록 안에서만 최소 버전을 맞춘다.
        compatible({ ...manager, version: config.manager.version }, item)
        item.minManager = DEV_VERSION
      }
      compatible(manager, item)
      await writeFile(join(plan.dir, item.asset), code)
      data.modules.push(item)
    }
    data.modules.sort((a, b) => a.id.localeCompare(b.id))
  }
  if (plan.mode === "modules") {
    data.moduleBase = plan.baseHash
    data.shortcuts = plan.base.shortcuts
  } else if (plan.mode !== "fixture") {
    data.shortcuts = []
    for (const { def, data: file, sha256 } of await signedFiles(dev)) {
      const { name, id, description, kind } = def
      const source = config.shortcuts[id]
      const v = dev ? DEV_VERSION : source.version
      if (!version(v)) throw Error(`단축어 버전 확인 필요 · ${id}`)
      const asset = `${id}-${v}.shortcut`
      await writeFile(join(plan.dir, asset), file)
      data.shortcuts.push({
        name,
        id,
        description,
        kind,
        asset,
        version: v,
        bytes: file.length,
        sha256,
        changes: source.changes ?? description,
        ...shortcutLink(source, dev),
      })
    }
  }
  validateRegistry(data)
  const bytes = Buffer.from(json(data))
  await writeFile(join(plan.dir, "registry.json"), bytes)
  if (plan.key) await writeFile(join(plan.dir, "registry.sig"), signedBytes(bytes, plan.key))
  const emitted = plan.mode === "modules"
    ? data.modules.filter((item) => !select || item.id === select.id)
    : [data.manager, ...data.modules, ...(data.shortcuts ?? [])]
  for (const item of emitted) verifyFile(await readFile(join(plan.dir, item.asset)), item)
  return data
}

export async function inline(
  dev: false | { registry: Uint8Array; sample?: Record<string, string>; basic?: boolean; updateBases?: string[] },
  origin: string,
  key: string
) {
  if (Buffer.from(key, "base64").length !== 32 || Buffer.from(key, "base64").toString("base64") !== key) {
    throw Error("원본 32바이트 공개 키를 표준 Base64로 지정하세요.")
  }
  const result = await build({
    entryPoints: ["src/bootstrap/inline.ts"],
    outfile: "bootstrap.js",
    bundle: true,
    write: false,
    platform: "neutral",
    format: "iife",
    globalName: "CutzBootstrap",
    target: "es2020",
    minify: true,
    legalComments: "none",
    footer: { js: dev && dev.basic ? "await CutzBootstrap.start(true)" : "await CutzBootstrap.start()" },
    define: {
      __DEV__: JSON.stringify(Boolean(dev)),
      __UPDATE_BASES__: JSON.stringify(dev ? (dev.updateBases ?? null) : null),
      __DEV_HASH__: JSON.stringify(dev ? createHash("sha256").update(dev.registry).digest("hex") : ""),
      __PUBLIC_KEY__: JSON.stringify(key),
      __ORIGIN__: JSON.stringify(origin),
      __SAMPLE__: JSON.stringify(dev ? (dev.sample ?? null) : null),
    },
  })
  const code = result.outputFiles[0].text
  if (!dev && (/CutzDev|downloadFileFromiCloud|inbox\/|테스트 공개 키/.test(code) || !code.includes(key))) {
    throw Error("배포용 시작 코드 분리 검사 실패")
  }
  return code
}

export async function embedded(base: string, registry: Registry) {
  const files: Record<string, string> = { tag: registry.tag }
  for (const asset of [
    "registry.json",
    "registry.sig",
    registry.manager.asset,
    ...registry.modules.map((m) => m.asset),
    ...(registry.shortcuts ?? []).map((s) => s.asset),
  ]) {
    const file = registry.tag + "/" + asset
    files[file] = (await readFile(join(base, file))).toString("base64")
  }
  return files
}

export function compareRelease(previous: Registry, next: Registry) {
  validateRegistry(previous)
  if (next.revision <= previous.revision) throw Error("배포 번호가 증가해야 합니다.")
  for (const item of [next.manager, ...next.modules, ...(next.shortcuts ?? [])]) {
    const old =
      "kind" in item
        ? previous.shortcuts?.find((s) => s.id === item.id)
        : "id" in item
          ? previous.modules.find((m) => m.id === item.id)
          : previous.manager
    if (old && compare(item.version, old.version) < 0) throw Error(`버전이 이전 배포보다 낮습니다 · ${item.asset}`)
    if (old && old.version === item.version && old.sha256 !== item.sha256)
      throw Error(`변경된 파일의 버전을 올리세요 · ${item.asset}`)
  }
}
