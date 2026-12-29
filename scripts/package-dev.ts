import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { unzipSync, zipSync } from "fflate"
import { validateRegistry } from "../src/core/validation.ts"
import { verifyFile } from "../src/core/crypto.ts"
import { buildDev } from "./build.ts"
import { DEV_VERSION } from "./pipeline.ts"

// 작업 폴더에 남은 구버전, 키, 임의 파일은 포장하지 않는다.
await buildDev()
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
} finally {
  await rm(work, { recursive: true, force: true })
}
