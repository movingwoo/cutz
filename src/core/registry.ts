import type { InstalledFile, ManagerInfo, ModuleInfo, Platform, Registry, SignedRegistry } from "./contracts.ts"
import { digest, verifyFile } from "./crypto.ts"
import { ensure, stepError } from "./errors.ts"
import { parse, replace } from "./io.ts"
import { withModule } from "./module-feed.ts"
import { compare, isId, isUUID, positive, validateRegistry, version } from "./validation.ts"

export function managerUpdate(p: Platform, registry: Registry, current: InstalledFile) {
  const item = registry.manager
  if (item.version !== current.version) return compare(item.version, current.version) > 0
  return !!(
    p.moduleBase && p.source.devUpdates && registry.devUpdate &&
    registry.revision > current.revision && item.sha256 !== current.sha256
  )
}

export function moduleUpdate(p: Platform, registry: Registry, item: ModuleInfo, current: InstalledFile) {
  if (item.version !== current.version) return compare(item.version, current.version) > 0
  const github = registry.devUpdate && p.source.devUpdates && p.moduleBase
  if (!github && (!registry.moduleBase || registry.moduleBase !== p.moduleBase)) return false
  if (registry.revision <= current.revision) return false
  if (item.sha256 !== current.sha256) return true
  try {
    // 단축어 링크만 바뀌면 설치된 JS와 설정은 그대로 사용한다.
    const { iCloudURL: currentURL, ...installed } = metadata(p, current, item.id)
    const { iCloudURL: nextURL, ...available } = item
    return JSON.stringify(available) !== JSON.stringify(installed)
  } catch {
    return false
  }
}

export function inspect(p: Platform, raw: SignedRegistry): Registry {
  ensure(p.verifySignature(raw.registry, raw.signature), "VERIFY_FAILED", "목록의 서명을 확인할 수 없습니다.")
  const value = parse(p, raw.registry)
  validateRegistry(value)
  if (value.moduleFeed) ensure(!p.moduleBase && value.modules.length === 0)
  if (value.moduleBase !== undefined || value.devUpdate) {
    ensure(p.moduleBase && (value.devUpdate ? p.source.devUpdates : p.moduleBase === value.moduleBase),
      "VERIFY_FAILED", "현재 설치본에 맞는 개발 업데이트 목록이 아닙니다.")
    const base = p.source.baseRegistry?.(value.tag)
    ensure(base && digest(base) === p.moduleBase)
    const trusted = parse(p, base)
    validateRegistry(trusted)
    ensure(trusted.tag === value.tag && trusted.revision === 1 && !trusted.moduleBase)
    ensure(
      (value.devUpdate || JSON.stringify(value.manager) === JSON.stringify(trusted.manager)) &&
        JSON.stringify(value.shortcuts) === JSON.stringify(trusted.shortcuts),
      "VERIFY_FAILED",
      value.devUpdate ? "Apple 단축어가 달라 이 설치본에 적용할 수 없습니다." : "모듈 파일로 Manager와 Apple 단축어를 교체할 수 없습니다."
    )
  } else if (p.moduleBase) ensure(digest(raw.registry) === p.moduleBase)
  return value
}

export async function fetchRegistry(p: Platform, source: Pick<Platform["source"], "readRegistry"> = p.source) {
  let raw = await source.readRegistry()
  if (!p.verifySignature(raw.registry, raw.signature)) raw = await source.readRegistry()
  return { raw, data: inspect(p, raw) }
}

export function saveRegistry(p: Platform, raw: SignedRegistry, revision: number) {
  const path = `releases/${revision}/registry`
  replace(p, path + ".json", raw.registry)
  replace(p, path + ".sig", raw.signature)
}

export function cached(p: Platform, revision: number, expectedHash?: string): Registry {
  ensure(positive(revision))
  const path = `releases/${revision}/registry`
  const registry = p.storage.read(path + ".json")
  const signature = p.storage.read(path + ".sig")
  ensure(registry && signature && (!expectedHash || digest(registry) === expectedHash))
  const value = inspect(p, { registry, signature })
  ensure(value.revision === revision)
  return value
}

export function findItem(data: Registry, id: string): ModuleInfo {
  const mod = data.modules.find((m) => m.id === id)
  ensure(mod, "VERIFY_FAILED", `목록에 ${id} 항목이 없습니다.`)
  return mod
}

// 복원, 재설치와 단축어 기록은 해당 시점에 승인한 모듈 설명을 사용한다.
export function registryForRef(p: Platform, id: string, ref: { revision: number; moduleRef?: string }) {
  return withModule(p, cached(p, ref.revision), id, ref.moduleRef)
}

export function metadata(p: Platform, ref: InstalledFile): ManagerInfo
export function metadata(p: Platform, ref: InstalledFile, id: string): ModuleInfo
export function metadata(p: Platform, ref: InstalledFile, id?: string): ManagerInfo | ModuleInfo {
  const data = id ? registryForRef(p, id, ref) : cached(p, ref.revision)
  const item = id ? findItem(data, id) : data.manager
  ensure(item.version === ref.version && item.sha256 === ref.sha256)
  return item
}

export function filePath(ref: InstalledFile, id?: string) {
  ensure(version(ref.version) && isUUID(ref.installId) && (id === undefined || isId(id)))
  const base = `${ref.version}/${ref.installId}`
  return id ? `modules/${id}/${base}/index.js` : `manager/${base}/manager.js`
}

export function checkFile(p: Platform, ref: InstalledFile, id?: string) {
  const info = id ? metadata(p, ref, id) : metadata(p, ref)
  verifyFile(p.storage.read(filePath(ref, id)), info)
}

export function importFile(p: Platform, ref: InstalledFile, id?: string) {
  checkFile(p, ref, id)
  try {
    return p.storage.importVerified(filePath(ref, id), ref.sha256)
  } catch (error) {
    throw stepError("importModule()", error)
  }
}

export function highest(p: Platform) {
  const revisions = p.storage
    .list("releases")
    .filter((f) => /^[1-9]\d*$/.test(f))
    .map(Number)
    .sort((a, b) => b - a)
  for (const revision of revisions) {
    try {
      cached(p, revision)
      return { revision, sha256: digest(p.storage.read(`releases/${revision}/registry.json`)!) }
    } catch {
      // 서명되지 않았거나 중단된 복사본은 순서 판단에 쓰지 않는다.
    }
  }
  return null
}
