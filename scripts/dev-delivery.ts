import { existsSync } from "node:fs"
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { MANAGER, moduleTarget, type Target, type Trust } from "../src/contracts/package.ts"
import { testInstallerKey } from "../src/host/test-installer.ts"
import { digest } from "../src/packages/crypto.ts"
import { pathFor } from "../src/packages/format.ts"
import { checkAdvance } from "../src/packages/verify.ts"
import { assetPath, ids, readPackage, trust } from "./pipeline.ts"
import { signedFiles, signedModuleFile } from "./shortcuts.ts"

export const githubDir = "published/dev"
export const hasPackage = (dir: string, t: Target) => existsSync(join(dir, pathFor(t), "descriptor.json"))

// 변경된 대상의 검증된 파일 세 개만 옮긴다. 다른 모듈과 이전 JS는 그대로 유지한다.
export async function deliverPackage(from: string, to: string, t: Target, p: Trust) {
  if (resolve(from) === resolve(to) || t.kind === "host" || p.channel !== "dev")
    throw Error("개발 패키지 복사 대상 확인 필요")
  const v = await readPackage(from, t, p)
  const old = hasPackage(to, t) ? await readPackage(to, t, p) : undefined
  if (old) {
    if (old.hash === v.hash) return
    checkAdvance(old, v)
  }
  const root = pathFor(t)
  const asset = assetPath(v.descriptor)
  const paths = [asset, root + "descriptor.sig", root + "descriptor.json"]
  await mkdir(to, { recursive: true })
  const tmp = await mkdtemp(join(to, ".copy-"))
  try {
    for (const path of paths) {
      await mkdir(dirname(join(tmp, path)), { recursive: true })
      await writeFile(join(tmp, path), await readFile(join(from, path)))
    }
    if ((await readPackage(tmp, t, p)).hash !== v.hash) throw Error("복사 도중 원본 변경")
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

export async function verifyDevelopment(dir = githubDir) {
  const p = trust(testInstallerKey, "dev")
  await signedFiles(true)
  const modules = existsSync(join(dir, "modules")) ? await ids(join(dir, "modules")) : []
  const targets: Target[] = [{ kind: "host", id: "host" }, MANAGER, ...modules.map(moduleTarget)]
  const names = new Set<string>()
  for (const target of targets) {
    const {
      descriptor: { manifest, shortcut },
    } = await readPackage(dir, target, p)
    const name = manifest.name.normalize("NFC").toLowerCase()
    if (names.has(name)) throw Error("중복 이름 · " + manifest.name)
    names.add(name)
    if (shortcut && digest(await signedModuleFile(manifest, true)) !== shortcut.sha256)
      throw Error("단축어 변경 · " + manifest.name)
  }
  return modules
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log("개발용 Core·Manager·단축어 및 모듈 검증 완료", await verifyDevelopment())
}
