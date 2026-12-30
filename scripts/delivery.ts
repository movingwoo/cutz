import { verifyListing } from "../src/manager/listing.ts"
import { existsSync } from "node:fs"
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { MANAGER, moduleTarget, type Target, type Trust } from "../src/contracts/package.ts"
import { installerKey } from "../src/host/installer.ts"
import { digest } from "../src/packages/crypto.ts"
import { pathFor } from "../src/packages/format.ts"
import { checkAdvance } from "../src/packages/verify.ts"
import { assetPath, ids, readPackage, trust } from "./pipeline.ts"
import { signedManager, signedModuleFile } from "./shortcuts.ts"
import { catalogRow } from "./catalog.ts"
import { verifyCatalog, type CatalogRow } from "../src/manager/sources/catalog.ts"

export const githubDir = "published"
export const hasPackage = (dir: string, t: Target) => existsSync(join(dir, pathFor(t), "descriptor.json"))

export async function listingFile(dir: string, t: Target, p: Trust) {
  const path = join(dir, pathFor(t), "listing.json")
  if (t.kind !== "module" || !existsSync(path)) return
  const bytes = await readFile(path)
  verifyListing(p, t.id, JSON.parse(bytes.toString("utf8")))
  return bytes
}

// 변경된 대상의 검증된 파일 세 개만 옮긴다. 다른 모듈과 이전 JS는 그대로 유지한다.
// 분류가 있는 모듈은 별도 서명된 검색 정보도 함께 전달한다.
export async function deliverPackage(from: string, to: string, t: Target, p: Trust) {
  if (resolve(from) === resolve(to) || t.kind === "host")
    throw Error("패키지 복사 대상 확인 필요")
  const v = await readPackage(from, t, p)
  const old = hasPackage(to, t) ? await readPackage(to, t, p) : undefined
  const root = pathFor(t)
  const asset = assetPath(v.descriptor)
  const changed = old?.hash !== v.hash
  if (old && changed) checkAdvance(old, v)
  const paths = changed ? [asset, root + "descriptor.sig", root + "descriptor.json"] : []
  const listing = await listingFile(from, t, p)
  const listingPath = root + "listing.json"
  const destination = join(to, listingPath)
  if (listing && (!existsSync(destination) || !listing.equals(await readFile(destination)))) paths.push(listingPath)
  if (!paths.length) return
  await mkdir(to, { recursive: true })
  const tmp = await mkdtemp(join(to, ".copy-"))
  try {
    for (const path of paths) {
      await mkdir(dirname(join(tmp, path)), { recursive: true })
      await writeFile(join(tmp, path), await readFile(join(from, path)))
    }
    if (paths.includes(listingPath)) await listingFile(tmp, t, p)
    if (changed && (await readPackage(tmp, t, p)).hash !== v.hash) throw Error("복사 도중 원본 변경")
    for (const path of paths) {
      const target = join(to, path)
      await mkdir(dirname(target), { recursive: true })
      if (path === asset && existsSync(target) && digest(await readFile(target)) === v.descriptor.sha256) continue
      await rename(join(tmp, path), target)
    }
    if ((await readPackage(to, t, p)).hash !== v.hash) throw Error("복사본 검증 실패")
  } finally {
    await rm(tmp, { recursive: true, force: true })
  }
}

export async function verifyPublished(dir = githubDir) {
  const p = trust(installerKey)
  await signedManager()
  const modules = existsSync(join(dir, "modules")) ? await ids(join(dir, "modules")) : []
  const targets: Target[] = [{ kind: "host", id: "host" }, MANAGER, ...modules.map(moduleTarget)]
  const names = new Set<string>()
  const rows: CatalogRow[] = []
  for (const target of targets) {
    const v = await readPackage(dir, target, p)
    const { manifest, shortcut } = v.descriptor
    if (target.kind === "module") rows.push(catalogRow(v, await listingFile(dir, target, p)))
    const name = manifest.name.normalize("NFC").toLowerCase()
    if (names.has(name)) throw Error("중복 이름 · " + manifest.name)
    names.add(name)
    if (shortcut && digest(await signedModuleFile(manifest)) !== shortcut.sha256)
      throw Error("단축어 변경 · " + manifest.name)
  }
  const catalog = JSON.parse(await readFile(join(dir, "catalog.json"), "utf8"))
  verifyCatalog(p, catalog)
  if (JSON.stringify(catalog.modules) !== JSON.stringify(rows)) throw Error("통합 목록과 게시 모듈이 다릅니다.")
  return modules
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log("Core·Manager·단축어 및 모듈 검증 완료", await verifyPublished())
}
