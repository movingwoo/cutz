import { realpathSync } from "node:fs"
import { build } from "esbuild"
import { createPublicKey, generateKeyPairSync, sign, verify as nodeVerify, type KeyObject } from "node:crypto"
import { readFile, writeFile, mkdir, readdir, mkdtemp, rename, rm, access } from "node:fs/promises"
import { join, resolve, dirname, relative } from "node:path"
import { runInNewContext } from "node:vm"
import { verifier } from "../src/platform/signature.ts"
import { digest, verifyFile } from "../src/packages/crypto.ts"
import { checkAdvance, checkExports, verify } from "../src/packages/verify.ts"
import { isId, pathFor, validateManifest, validCloudLink } from "../src/packages/format.ts"
import { dictionary, record } from "../src/sdk/validation.ts"
import type { Channel, Descriptor, Manifest, Target, Trust, Verified } from "../src/contracts/package.ts"
import { signedModuleFile, validateModuleName } from "./shortcuts.ts"

export const DEV_VERSION = "0.0.1"
export const devDir = "dist/dev/CutzPackages/dev"
export const readJSON = async (path: string) => JSON.parse(await readFile(path, "utf8"))
export const json = (value: unknown) => JSON.stringify(value, null, 2) + "\n"
export function temporaryKey() {
  return generateKeyPairSync("ed25519").privateKey
}
export function publicBase64(key: KeyObject) {
  const jwk = createPublicKey(key).export({ format: "jwk" })
  if (jwk.crv !== "Ed25519" || !jwk.x) throw Error("Ed25519 키가 필요합니다.")
  return Buffer.from(jwk.x, "base64url").toString("base64")
}
export function trust(pub: string, channel: Channel): Trust {
  const raw = Buffer.from(pub, "base64")
  if (raw.length !== 32 || raw.toString("base64") !== pub) throw Error("공개 키 형식 오류")
  return {
    channel,
    verifySignature: verifier(raw),
    encode: (s) => Buffer.from(s),
    decode: (d) => Buffer.from(d).toString("utf8"),
  }
}
export function signedBytes(bytes: Uint8Array, key: KeyObject) {
  const sig = sign(null, bytes, key)
  if (
    !nodeVerify(null, bytes, createPublicKey(key), sig) ||
    !verifier(Buffer.from(publicBase64(key), "base64"))(bytes, sig)
  )
    throw Error("서명 확인 실패")
  return sig
}
export type Product = {
  code: Uint8Array
  manifest: Manifest
  hasSettings: boolean
  shortcut?: Descriptor["shortcut"]
  inputs: string[]
}
export function inspectCode(code: Uint8Array) {
  const module: { exports: unknown } = { exports: {} }
  const math = Object.create(Math)
  math.random = () => {
    throw Error("모듈을 불러올 때 난수를 사용할 수 없습니다.")
  }
  runInNewContext(
    Buffer.from(code).toString("utf8"),
    { module, exports: module.exports, Math: math },
    { timeout: 3000, contextCodeGeneration: { strings: false, wasm: false } },
  )
  return module.exports
}
function boundary(t: Target, files: string[], root: string) {
  for (const file of files) {
    if (file === "entry.cjs") continue
    const path = relative(process.cwd(), resolve(file))
    if (/(?:^|\/)(tests|fixtures)(\/|$)|\.test\.|\.spec\./.test(path)) throw Error("시험 파일 포함 · " + path)
    if (t.kind === "module") {
      const local = resolve(file).startsWith(realpathSync(join(root, t.id)) + "/")
      if (!local && !/^src\/(sdk|contracts)\//.test(path)) throw Error("모듈 경계 위반 · " + path)
    } else if (
      path.startsWith("src/automations/") ||
      (t.kind === "host" && path.startsWith("src/manager/")) ||
      (t.kind === "manager" && path.startsWith("src/host/"))
    )
      throw Error("패키지 경계 위반 · " + path)
  }
}
async function bundle(t: Target, entry: string, root: string, defaultTitle?: string) {
  const member = t.kind === "manager" ? "{ main }" : "spec"
  const wrap = defaultTitle ? 'import { withDefault } from "./src/sdk/default.ts";' : ""
  const exports = defaultTitle ? "withDefault(spec," + JSON.stringify(defaultTitle) + ")" : member
  const b = await build({
    stdin: {
      sourcefile: "entry.cjs",
      resolveDir: process.cwd(),
      contents: `import ${member} from ${JSON.stringify(resolve(entry))}; ${wrap} module.exports = ${exports}`,
    },
    bundle: true,
    write: false,
    platform: "neutral",
    target: "es2020",
    format: "cjs",
    minify: true,
    legalComments: "none",
    banner: { js: "(() => {" },
    footer: { js: "})();" },
    metafile: true,
    outfile: "bundle.js",
  })
  const inputs = Object.keys(b.metafile.inputs)
  boundary(t, inputs, root)
  const file = b.outputFiles[0]
  if (/\b(?:importModule|require|import)\s*\(/.test(file.text)) throw Error("런타임 import 금지")
  return { code: file.contents, inputs }
}
export async function compileModule(
  id: string,
  channel: Channel = "dev",
  root = "src/automations",
): Promise<Product> {
  if (!isId(id)) throw Error("유효한 모듈 ID가 필요합니다.")
  const dir = join(root, id)
  const { devICloudURL, iCloudURL, shortcutVersion = "0.1.0", ...m } = await readJSON(join(dir, "manifest.json"))
  validateManifest(m)
  validateModuleName(m.name)
  if (m.kind !== "module" || m.id !== id) throw Error("모듈 ID 확인 필요 · " + id)
  for (const url of [devICloudURL, iCloudURL]) {
    if (url !== undefined && !validCloudLink(url)) throw Error("iCloud 단축어 링크 형식을 확인하세요.")
  }
  if (devICloudURL && devICloudURL.toLowerCase() === iCloudURL?.toLowerCase())
    throw Error("채널별 링크를 분리하세요.")
  const dev = channel === "dev",
    url = dev ? devICloudURL : iCloudURL
  const shortcut = url
    ? {
        id,
        name: m.name,
        version: shortcutVersion,
        iCloudURL: url,
        sha256: digest(await signedModuleFile(m, dev)),
      }
    : undefined
  if (!dev && !shortcut && root === "src/automations")
    throw Error("배포용 Apple 서명본과 iCloud 링크가 필요합니다.")
  await Promise.all(["README.md", "index.test.ts"].map((f) => access(join(dir, f))))
  const entry = join(dir, "index.ts")
  let result = await bundle(m, entry, root)
  for (const path of result.inputs) {
    if (!resolve(path).startsWith(realpathSync(dir) + "/") || !path.endsWith(".ts")) continue
    const text = await readFile(path, "utf8")
    if (
      /\b(?:FileManager|Keychain|Request|importModule|Script|Safari|Pasteboard|Device|Notification|WebView|Alert|UITable|eval|Function|globalThis)\b|\bMath\.random\s*\(|\.\s*run\s*\(/.test(
        text,
      )
    )
      throw Error("SDK와 실행 컨텍스트만 사용하세요 · " + path)
  }
  const spec = inspectCode(result.code)
  if (!record(spec) || typeof spec.validate !== "function") throw Error("validate 함수가 필요합니다.")
  if (spec.interactive === undefined) {
    const out = spec.validate(Object.freeze({}))
    if (!record(out) || out.ok !== true || !dictionary(out.value)) throw Error("입력 화면이 필요합니다.")
    result = await bundle(m, entry, root, m.name)
  }
  const hasSettings = typeof spec.settings === "function"
  checkExports(inspectCode(result.code), { manifest: m, hasSettings })
  return { ...result, manifest: { ...m, version: dev ? DEV_VERSION : m.version }, hasSettings, shortcut }
}

export async function compileBase(
  kind: "host" | "manager",
  channel: Channel,
  pub: string,
  repository = "",
): Promise<Product> {
  const cfg = (await readJSON("release.json"))[kind]
  const manifest: Manifest = {
    kind,
    id: kind,
    name: kind === "host" ? "Cutz" : "Cutz Manager",
    description: cfg.changes,
    requiredApps: [],
    permissions: [],
    networkHosts: [],
    ...cfg,
    version: channel === "dev" ? DEV_VERSION : cfg.version,
  }
  validateManifest(manifest)
  if (kind === "manager") {
    const result = await bundle(manifest, "src/manager/index.ts", "")
    checkExports(inspectCode(result.code), { manifest, hasSettings: false })
    return { ...result, manifest, hasSettings: false }
  }
  trust(pub, channel)
  if ((repository || channel === "release") && !/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(repository))
    throw Error("저장소 형식은 owner/repo입니다.")
  const b = await build({
    entryPoints: ["src/host/entry.ts"],
    bundle: true,
    write: false,
    platform: "neutral",
    target: "es2020",
    format: "iife",
    globalName: "Cutz",
    metafile: true,
    minify: true,
    legalComments: "none",
    footer: { js: "await Cutz.start()" },
    define: {
      __CHANNEL__: JSON.stringify(channel),
      __PUBLIC_KEY__: JSON.stringify(pub),
      __REPOSITORY__: JSON.stringify(repository),
    },
  })
  const inputs = Object.keys(b.metafile.inputs)
  boundary(manifest, inputs, "")
  return { code: b.outputFiles[0].contents, inputs, manifest, hasSettings: false }
}
export async function readPackage(dir: string, t: Target, p: Trust) {
  const base = join(dir, pathFor(t))
  const bytes = await readFile(join(base, "descriptor.json"))
  const signature = await readFile(join(base, "descriptor.sig"))
  const v = verify(p, t, { bytes, signature })
  const code = await readFile(join(dir, assetPath(v.descriptor)))
  verifyFile(code, v.descriptor)
  if (t.kind !== "host") checkExports(inspectCode(code), v.descriptor)
  return v
}
export const assetPath = (d: Descriptor) =>
  d.manifest.kind === "host" ? "host/Cutz.js" : "assets/" + d.sha256 + ".js"
export async function writePackage(
  dir: string,
  channel: Channel,
  key: KeyObject,
  product: Product,
  revision?: number,
) {
  const { code, manifest, hasSettings, shortcut } = product
  const p = trust(publicBase64(key), channel)
  const base = join(dir, pathFor(manifest))
  const exists = await access(join(base, "descriptor.json")).then(
    () => true,
    () => false,
  )
  const old = exists ? await readPackage(dir, manifest, p) : undefined
  const descriptor: Descriptor = {
    schema: 2,
    channel,
    revision: old?.descriptor.revision ?? 1,
    manifest,
    bytes: code.length,
    sha256: digest(code),
    hasSettings,
    shortcut,
  }
  if (old && digest(Buffer.from(json(descriptor))) === old.hash) return old
  descriptor.revision = revision ?? (old ? old.descriptor.revision + 1 : 1)
  const bytes = Buffer.from(json(descriptor))
  const signature = signedBytes(bytes, key)
  const next = verify(p, manifest, { bytes, signature })
  if (old) checkAdvance(old, next)
  if (manifest.kind !== "host") checkExports(inspectCode(code), descriptor)
  await mkdir(base, { recursive: true })
  const asset = join(dir, assetPath(descriptor))
  await mkdir(dirname(asset), { recursive: true })
  const temp = await mkdtemp(join(dir, ".package-"))
  try {
    if (manifest.kind === "host") {
      await writeFile(join(temp, "Cutz.js"), code)
      await rename(join(temp, "Cutz.js"), asset)
    } else {
      try {
        await writeFile(asset, code, { flag: "wx" })
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e
      }
    }
    verifyFile(await readFile(asset), descriptor)
    for (const [name, data] of [
      ["descriptor.json", bytes],
      ["descriptor.sig", signature],
    ] as const)
      await writeFile(join(temp, name), data)
    for (const name of ["descriptor.sig", "descriptor.json"]) await rename(join(temp, name), join(base, name))
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
  return readPackage(dir, manifest, p)
}
export async function ids(root = "src/automations") {
  const entries = await readdir(root, { withFileTypes: true })
  return entries
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()
}
