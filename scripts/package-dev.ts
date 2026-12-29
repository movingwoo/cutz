import { mkdir, readFile, writeFile, rename, mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { zipSync, unzipSync } from "fflate"
import { buildDev, developmentKey } from "./build.ts"
import { devDir, publicBase64, assetPath, ids, readPackage, trust } from "./pipeline.ts"
import { MANAGER, moduleTarget, type Target } from "../src/contracts/package.ts"
import { pathFor } from "../src/packages/format.ts"
import { githubDir, verifyDevelopment } from "./dev-delivery.ts"
import { signedFiles } from "./shortcuts.ts"
import { digest } from "../src/packages/crypto.ts"

const args = process.argv.slice(2)
if (args.length > 1 || args.some((k) => !["--github", "--pack-only"].includes(k)))
  throw Error("package:dev [--github | --pack-only]")
const github = args.includes("--github")
if (!args.includes("--pack-only")) await buildDev(undefined, github)
if (github) console.log("GitHub 게시용 로컬 파일 검증", await verifyDevelopment())
const p = trust(publicBase64(await developmentKey()), "dev")
const files: Record<string, Buffer> = {}
const source = github ? githubDir : devDir
await mkdir("dist/dev/Shortcuts", { recursive: true })
for (const { def, data } of await signedFiles(true)) {
  const name = "Shortcuts/" + def.name + ".shortcut"
  await writeFile(join("dist/dev", name), data)
  // GitHub를 사용하는 설치기에만 원격 Core를 확인하는 Manager 단축어를 동봉한다.
  if (github || def.kind === "helper") files[name] = data
}
// 작업 폴더에 남은 구버전, 키, 임의 파일은 포장하지 않는다.
const targets: Target[] = [MANAGER, { kind: "host", id: "host" }, ...(await ids()).map(moduleTarget)]
for (const t of targets) {
  const v = await readPackage(source, t, p)
  const d = v.descriptor
  for (const path of [pathFor(t) + "descriptor.json", pathFor(t) + "descriptor.sig", assetPath(d)])
    files["CutzPackages/dev/" + path] = await readFile(join(source, path))
  if (t.kind === "module") {
    const name = "Shortcuts/" + d.manifest.name + (d.shortcut ? ".shortcut" : ".unsigned.json")
    files[name] = await readFile("dist/dev/" + name)
    if (d.shortcut && digest(files[name]) !== d.shortcut.sha256)
      throw Error("단축어 확인 필요 · " + d.manifest.name)
  }
}
files["START.txt"] = await readFile("shortcuts/START.txt")
files["THIRD_PARTY_NOTICES.txt"] = await readFile("install/THIRD_PARTY_NOTICES.txt")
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
  console.log("dist/Cutz-Dev.zip · 독립 패키지", targets.length)
} finally {
  await rm(work, { recursive: true, force: true })
}
