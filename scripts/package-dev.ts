import { execFileSync } from "node:child_process"
import { createPrivateKey } from "node:crypto"
import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { unzipSync, zipSync } from "fflate"
import { validateRegistry } from "../src/core/validation.ts"
import { digest, verifyFile } from "../src/core/crypto.ts"
import { installerMessage, testInstallerKey } from "../src/bootstrap/test-installer.ts"
import { buildDev } from "./build.ts"
import { writeDevUpdates } from "./dev-updates.ts"
import { DEV_VERSION, json, publicBase64, signedBytes } from "./pipeline.ts"

const publish = process.argv.includes("--install")
const key = publish && !process.env.CI ? createPrivateKey(await readFile(".cutz/dev-private.pem")) : undefined
if (publish && (!key || publicBase64(key) !== testInstallerKey))
  throw Error("Cutz Manager 단축어와 일치하는 개발 키가 필요합니다.")
// 작업 폴더에 남은 구버전, 키, 임의 파일은 포장하지 않는다.
// 같은 Apple 실행기를 쓰는 두 공개 테스트판의 설치 경로를 유지한다. 최신 설치본을 먼저 확인한다.
await buildDev(key ? [
  "95fc498099799b3c911c181042f8ef7f498fcf5ae887ddd2d44012f359609dd1",
  "b385b2068a8d87732e4812c8ffa03f88d517a9b7588905eaca7a7d4d6ac0616a",
] : undefined)
const tag = "v" + DEV_VERSION
const base = "CutzDev/" + tag + "/"
const files: Record<string, Buffer> = {}
const read = async (path: string) => (files["Cutz-Dev/" + path] = await readFile(join("dist/dev", path)))
const registry: unknown = JSON.parse((await read(base + "registry.json")).toString("utf8"))
validateRegistry(registry)
if (registry.tag !== tag || !registry.shortcuts?.length) throw Error("개발 목록과 단축어를 확인하세요.")
files["Cutz-Dev/START.txt"] = await readFile("shortcuts/START.txt")
for (const path of ["standalone.js", "basic.js", "bootstrap.js", "CutzDev/index.json", base + "registry.sig"])
  await read(path)
for (const file of [registry.manager, ...registry.modules, ...registry.shortcuts]) {
  const bytes = await read(base + file.asset)
  verifyFile(bytes, file)
  if ("kind" in file) files["Cutz-Dev/Shortcuts/" + file.name + ".shortcut"] = bytes
}

// 한글 파일명에는 ZIP의 UTF-8 플래그가 필요하다. 압축을 풀어 이름과 원본 바이트를 다시 대조한다.
const work = await mkdtemp("dist/package-")
try {
  const zip = join(work, "Cutz-Dev.zip")
  await writeFile(zip, zipSync(files))
  const unpacked = unzipSync(await readFile(zip))
  for (const [path, bytes] of Object.entries(files)) {
    if (!unpacked[path] || !bytes.equals(unpacked[path])) throw Error("압축 파일 검증 실패 · " + path)
  }
  await rename(zip, "dist/Cutz-Dev.zip")
  console.log(`dist/Cutz-Dev.zip · 단축어 ${registry.shortcuts.length}개`)
  // 평소 개발 빌드와 CI는 GitHub에 올리는 테스트 설치본을 변경하지 않는다.
  if (key) {
    const next = await writeDevUpdates("install/updates", registry, key, join("dist/dev", base))
    console.log(`install/updates · 발행 번호 ${next.revision} · Manager와 모듈 ${next.modules.length}개`)
    const bytes = files["Cutz-Dev/standalone.js"]
    const script = bytes.toString("utf8")
    const name = "Cutz Test"
    const document = json({
      always_run_in_app: false,
      icon: { color: "blue", glyph: "magic" },
      name,
      script,
      share_sheet_inputs: [],
    })
    // 설치 예제도 이 빌드의 Git 객체에 고정한다. 나중에 main이 바뀌어도 같은 파일을 받는다.
    const blob = execFileSync("git", ["hash-object", "--stdin"], { input: bytes, encoding: "utf8" }).trim()
    const sha256 = digest(bytes)
    const message = installerMessage(blob, bytes.length, sha256)
    const signature = signedBytes(Buffer.from(message), key).toString("base64")
    const manifest = json({ blob, bytes: bytes.length, sha256, signature })
    const guide = (await readFile("install/README.md", "utf8"))
      .replace(/const blob = "[0-9a-f]{40}"/, `const blob = "${blob}"`)
      .replace(/data\.getBytes\(\)\.length !== \d+/, `data.getBytes().length !== ${bytes.length}`)
    if (!guide.includes(blob) || !guide.includes("data.getBytes().length !== " + bytes.length))
      throw Error("install/README.md의 다운로드 예제를 확인하세요.")
    for (const [path, body] of [
      [name + ".js", script], [name + ".scriptable", document], ["README.md", guide], ["manager.json", manifest],
    ]) {
      await writeFile(join(work, path), body)
      await rename(join(work, path), join("install", path))
    }
    console.log("install/Cutz Test.js · install/Cutz Test.scriptable · install/manager.json")
  }
} finally {
  await rm(work, { recursive: true, force: true })
}
