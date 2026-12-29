import { createPrivateKey, type KeyObject } from "node:crypto"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import {
  compileBase,
  compileModule,
  devDir,
  ids,
  json,
  publicBase64,
  temporaryKey,
  writePackage,
  readPackage,
  trust,
} from "./pipeline.ts"
import { moduleWorkflow, signedModuleFile } from "./shortcuts.ts"
import { developmentRepository, testInstallerKey } from "../src/host/test-installer.ts"
import { deliverPackage, githubDir, hasPackage } from "./dev-delivery.ts"
import { moduleTarget, MANAGER } from "../src/contracts/package.ts"
import { isId } from "../src/packages/format.ts"

export async function developmentKey() {
  const path = process.env.CI ? ".cutz/ci-private.pem" : ".cutz/dev-private.pem"
  await mkdir(".cutz", { recursive: true, mode: 0o700 })
  try {
    return createPrivateKey(await readFile(path))
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e
    const key = temporaryKey()
    await writeFile(path, key.export({ format: "pem", type: "pkcs8" }), { mode: 0o600, flag: "wx" })
    return key
  }
}
export async function buildTarget(id: string, key: KeyObject, dir = devDir, repository = "") {
  const product =
    id === "host" || id === "manager"
      ? await compileBase(id, "dev", publicBase64(key), repository)
      : await compileModule(id)
  const v = await writePackage(dir, "dev", key, product)
  if (dir === devDir) {
    const graphs = "dist/dev/graphs"
    await mkdir(graphs, { recursive: true })
    await writeFile(join(graphs, id + ".json"), json(product.inputs))
    if (product.manifest.kind === "module") {
      await mkdir("dist/dev/Shortcuts", { recursive: true })
      const base = "dist/dev/Shortcuts/" + product.manifest.name
      if (product.shortcut) await writeFile(base + ".shortcut", await signedModuleFile(product.manifest, true))
      else await writeFile(base + ".unsigned.json", json(moduleWorkflow(product.manifest, true)))
    }
  }
  console.log(id, v.descriptor.manifest.version, "발행", v.descriptor.revision, product.code.length, "bytes")
  return v
}
export async function buildDev(selected?: string, github = false, modulesOnly = false) {
  const key = await developmentKey()
  const pub = publicBase64(key),
    p = trust(pub, "dev")
  if (github && (process.env.CI || pub !== testInstallerKey))
    throw Error("개발 Manager와 일치하는 개발 키가 필요합니다.")
  const targets = selected ? [selected] : [...(modulesOnly ? [] : ["host", "manager"]), ...(await ids())]
  const sync = process.env.CUTZ_SYNC_DIR ? resolve(process.env.CUTZ_SYNC_DIR, "CutzPackages/dev") : undefined
  if (sync && (sync === resolve(devDir) || sync === resolve(githubDir)))
    throw Error("동기화 폴더와 빌드 폴더를 구분하세요.")
  const names = new Set<string>()
  for (const id of targets) {
    if (!isId(id) && (modulesOnly || !["manager", "host"].includes(id))) throw Error("대상 ID 확인 필요")
    if (id === "host") {
      await buildTarget(id, key, devDir)
      if (github) await buildTarget(id, key, githubDir, developmentRepository)
      continue
    }
    const target = id === "manager" ? MANAGER : moduleTarget(id)
    // 새 작업 폴더에서도 이미 배포한 발행 번호를 잇는다. 시험 키와 배포용 개발 키를 섞지 않는다.
    if (pub === testInstallerKey && hasPackage(githubDir, target)) {
      const publicVersion = await readPackage(githubDir, target, p)
      const local = hasPackage(devDir, target) ? await readPackage(devDir, target, p) : undefined
      if (!local || publicVersion.descriptor.revision > local.descriptor.revision)
        await deliverPackage(githubDir, devDir, target, p)
    }
    const item = await buildTarget(id, key, devDir)
    const name = item.descriptor.manifest.name.normalize("NFC").toLowerCase()
    if (names.has(name)) throw Error("이름 중복 · " + name)
    names.add(name)
    if (github) await deliverPackage(devDir, githubDir, target, p)
    if (sync) await deliverPackage(devDir, sync, target, p)
  }
}
export function devArgs(args: string[]) {
  const names = args.filter((arg) => arg !== "--github")
  if (names.length > 1 || names.some((name) => name.startsWith("-")))
    throw Error("대상 ID 하나와 선택 옵션 --github만 지원합니다.")
  return { id: names[0], github: args.includes("--github") }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { id, github } = devArgs(process.argv.slice(2))
  await buildDev(id, github)
}
