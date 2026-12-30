import { mkdir, readFile, writeFile, rename, mkdtemp, rm } from "node:fs/promises"
import { join } from "node:path"
import { zipSync, unzipSync } from "fflate"
import { buildPackages, localSigningKey } from "./build.ts"
import { localDir, publicBase64, assetPath, ids, readPackage, trust } from "./pipeline.ts"
import { MANAGER, moduleTarget, type Target } from "../src/contracts/package.ts"
import { pathFor } from "../src/packages/format.ts"
import { githubDir, listingFile, verifyPublished } from "./delivery.ts"
import { managerShortcut, signedManager } from "./shortcuts.ts"
import { digest } from "../src/packages/crypto.ts"

const args = process.argv.slice(2)
if (args.length > 1 || args.some((k) => !["--github", "--pack-only"].includes(k)))
  throw Error("package [--github | --pack-only]")
const github = args.includes("--github")
if (!args.includes("--pack-only")) await buildPackages(undefined, github)
if (github) console.log("GitHub 게시용 로컬 파일 검증", await verifyPublished())
const p = trust(publicBase64(await localSigningKey()))
const files: Record<string, Buffer> = {}
const source = github ? githubDir : localDir
await mkdir("dist/Shortcuts", { recursive: true })
const managerFile = "Shortcuts/" + managerShortcut.name + ".shortcut"
const manager = await signedManager()
await writeFile(join("dist", managerFile), manager)
// GitHub를 사용하는 설치기에만 원격 Core를 확인하는 Manager 단축어를 동봉한다.
if (github) {
  files[managerFile] = manager
  files["CutzPackages/catalog.json"] = await readFile(join(source, "catalog.json"))
}
// 작업 폴더에 남은 구버전, 키, 임의 파일은 포장하지 않는다.
const targets: Target[] = [MANAGER, { kind: "host", id: "host" }, ...(await ids()).map(moduleTarget)]
for (const t of targets) {
  const v = await readPackage(source, t, p)
  const d = v.descriptor
  for (const path of [pathFor(t) + "descriptor.json", pathFor(t) + "descriptor.sig", assetPath(d)])
    files["CutzPackages/" + path] = await readFile(join(source, path))
  if (t.kind === "module") {
    const listing = await listingFile(source, t, p)
    if (listing) files["CutzPackages/" + pathFor(t) + "listing.json"] = listing
    const name = "Shortcuts/" + d.manifest.name + (d.shortcut ? ".shortcut" : ".unsigned.json")
    files[name] = await readFile("dist/" + name)
    if (d.shortcut && digest(files[name]) !== d.shortcut.sha256)
      throw Error("단축어 확인 필요 · " + d.manifest.name)
  }
}
files["START.txt"] = await readFile("shortcuts/START.txt")
files["THIRD_PARTY_NOTICES.txt"] = await readFile("install/THIRD_PARTY_NOTICES.txt")
// 한글 파일명에는 ZIP의 UTF-8 플래그가 필요하다. 압축을 풀어 이름과 원본 바이트를 다시 대조한다.
const work = await mkdtemp("dist/package-")
try {
  const zip = join(work, "Cutz.zip")
  await writeFile(zip, zipSync(files))
  const unpacked = unzipSync(await readFile(zip))
  for (const [path, bytes] of Object.entries(files)) {
    if (!unpacked[path] || !bytes.equals(unpacked[path])) throw Error("압축 파일 검증 실패 · " + path)
  }
  await rename(zip, "dist/Cutz.zip")
  console.log("dist/Cutz.zip · 독립 패키지", targets.length)
} finally {
  await rm(work, { recursive: true, force: true })
}
