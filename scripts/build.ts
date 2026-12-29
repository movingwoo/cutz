import { createHash, createPrivateKey, type KeyObject } from "node:crypto"
import { cp, mkdir, readFile, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { writeDevUpdates } from "./dev-updates.ts"
import { signedModuleFile } from "./shortcuts.ts"
import { DEV_VERSION, embedded, inline, json, makeRelease, publicBase64, temporaryKey } from "./pipeline.ts"

async function developmentKey() {
  if (process.env.CI) return temporaryKey()
  const path = ".cutz/dev-private.pem"
  try {
    return createPrivateKey(await readFile(path))
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") throw err
    const key = temporaryKey()
    await writeFile(path, key.export({ format: "pem", type: "pkcs8" }), { mode: 0o600, flag: "wx" })
    return key
  }
}

export async function writeDev(base: string, key: KeyObject, moduleRoot?: string, updateBases?: string[], updates?: string) {
  const pub = publicBase64(key)
  const dir = join(base, "CutzDev")
  const target = join(dir, "v" + DEV_VERSION)
  const current = await makeRelease({ dir: target, key, mode: "development", moduleRoot })
  await mkdir(join(base, "Shortcuts"), { recursive: true })
  for (const file of current.shortcuts ?? []) {
    await cp(join(target, file.asset), join(base, "Shortcuts", file.name + ".shortcut"))
  }
  for (const item of current.modules) {
    if (!moduleRoot && item.iCloudURL)
      await writeFile(join(base, "Shortcuts", item.name + ".shortcut"), await signedModuleFile(item, true))
  }
  const registry = await readFile(join(target, "registry.json"))
  if (updateBases) {
    const hash = createHash("sha256").update(registry).digest("hex")
    updateBases = updateBases.filter(base => base !== hash)
  }
  await writeFile(join(dir, "index.json"), json([current.tag]))
  const label = "Cutz Dev · 기기 내 서명된 개발 파일"
  await writeFile(join(base, "bootstrap.js"), await inline({ registry }, label, pub))
  const sample = await embedded(dir, current)
  if (updates) {
    // 기기에 이미 설치 기록이 있더라도 같은 Core에 실린 목록을 오프라인으로 확인한다.
    const next = await writeDevUpdates(updates, current, key, target)
    sample.updates = await readFile(join(updates, "registry.json"), "base64")
    console.log(`${updates} · 발행 번호 ${next.revision} · Manager와 모듈 ${next.modules.length}개`)
  }
  await writeFile(join(base, "standalone.js"), await inline({ registry, sample, updateBases }, label, pub))
  await writeFile(join(base, "basic.js"), await inline({ registry, sample, basic: true }, label, pub))
  return current
}

export async function buildDev(updateBases?: string[], updates?: string) {
  await mkdir(".cutz", { recursive: true, mode: 0o700 })
  const base = "dist/dev"
  const dir = join(base, "CutzDev")
  const current = await writeDev(base, await developmentKey(), undefined, updateBases, updates)
  const sync = process.env.CUTZ_SYNC_DIR
  if (sync) {
    const dest = resolve(sync, "CutzDev")
    if (dest === resolve(dir)) throw Error("개발 파일과 동기화 위치가 같습니다.")
    await mkdir(dest, { recursive: true })
    await cp(join(dir, current.tag), join(dest, current.tag), { recursive: true })
    await cp(join(dir, "index.json"), join(dest, "index.json"))
  }
  console.log(`Cutz Dev · ${current.tag} · ${base}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await buildDev()
