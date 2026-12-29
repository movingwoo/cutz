import { createPrivateKey } from "node:crypto"
import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { unzipSync, zipSync } from "fflate"
import { validateRegistry } from "../src/core/validation.ts"
import { digest, verifyFile } from "../src/core/crypto.ts"
import { coreName, testInstallerKey } from "../src/bootstrap/test-installer.ts"
import { checkPrevious, packageCore } from "./core-package.ts"
import { buildDev } from "./build.ts"
import { writeDevUpdates } from "./dev-updates.ts"
import { DEV_VERSION, json, publicBase64 } from "./pipeline.ts"

const publish = process.argv.includes("--install")
const key = publish && !process.env.CI ? createPrivateKey(await readFile(".cutz/dev-private.pem")) : undefined
if (publish && (!key || publicBase64(key) !== testInstallerKey))
  throw Error("Cutz Manager 단축어와 일치하는 개발 키가 필요합니다.")
// 작업 폴더에 남은 구버전, 키, 임의 파일은 포장하지 않는다.
// 같은 Apple 실행기를 쓰는 기존 공개 테스트판의 설치 경로를 유지한다. 최신 설치본을 먼저 확인한다.
const previous = key && checkPrevious(JSON.parse(await readFile("install/manager.json", "utf8")), key)
await buildDev(previous?.bases)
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

const current = digest(files["Cutz-Dev/" + base + "registry.json"])
const core = key && previous && packageCore(
  files["Cutz-Dev/standalone.js"], key, [current, ...previous.bases.filter(b => b !== current)], previous
)
if (core) {
  files["Cutz-Dev/standalone.js"] = core.bytes
  await writeFile("dist/dev/standalone.js", core.bytes)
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
  if (key && core) {
    const next = await writeDevUpdates("install/updates", registry, key, join("dist/dev", base))
    console.log(`install/updates · 발행 번호 ${next.revision} · Manager와 모듈 ${next.modules.length}개`)
    const bytes = files["Cutz-Dev/standalone.js"]
    const script = bytes.toString("utf8")
    const name = coreName
    const document = json({
      always_run_in_app: false,
      icon: { color: "blue", glyph: "magic" },
      name,
      script,
      share_sheet_inputs: [],
    })
    const { blob } = core.manifest
    const manifest = json(core.manifest)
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
    console.log("install/Cutz Core.js · install/Cutz Core.scriptable · install/manager.json ·", core.manifest.revision)
  }
} finally {
  await rm(work, { recursive: true, force: true })
}
