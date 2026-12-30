import type { Admin } from "../contracts/manager.ts"
import { MANAGER, moduleTarget, type Platform, type Target, type Verified } from "../contracts/package.ts"
import { checkAdvance, verify } from "../packages/verify.ts"
import { latest, remember } from "../packages/activate.ts"
import { isHash, isId } from "../packages/format.ts"
import { ensure } from "../packages/errors.ts"
import { parse, putJson, readJson } from "../packages/io.ts"
import { transaction, expectState } from "../packages/state.ts"
import { record } from "../sdk/validation.ts"
import { fetchSigned, localFile, read } from "../platform/transport.ts"
import { list, type Listing as Sources } from "./sources/catalog.ts"
import { verifyListing, type SignedListing, type Listing } from "./listing.ts"

const cachePath = "catalog/modules.json"
type Entry = { id: string; key?: string; hash: string; listing?: SignedListing }
export type Catalog = { available: Map<string, Verified>; listings: Map<string, Listing> }
function cache(p: Platform): Entry[] {
  try {
    const v = readJson(p, cachePath)
    if (Array.isArray(v) && v.every((e) => record(e) && isId(e.id) && isHash(e.hash))) return v
  } catch {
    /* 서명된 설명을 다시 조회한다. */
  }
  return []
}
export function catalog(p: Platform, only?: Set<string>, listings?: Map<string, Listing>) {
  const result = new Map<string, Verified>()
  for (const { id, listing } of cache(p)) {
    if (only && !only.has(id)) continue
    try {
      const v = latest(p, moduleTarget(id))
      if (v) {
        result.set(id, v)
        if (listing && listings) listings.set(id, verifyListing(p, id, listing))
      }
    } catch {
      /* 한 항목의 손상이 다른 항목을 가리지 않는다. */
    }
  }
  return result
}
// GitHub와 개발 동기화 폴더에 같은 ID가 있으면 서명된 발행 번호로 비교한다.
async function fromFolder(p: Platform, t: Target, remote?: Verified) {
  const local = verify(p, t, await fetchSigned({ repository: "" }, t))
  if (!remote) return local
  if (local.descriptor.revision === remote.descriptor.revision) ensure(local.hash === remote.hash)
  return local.descriptor.revision > remote.descriptor.revision ? local : remote
}

export async function refresh(admin: Admin, result?: Catalog) {
  const p = admin.platform
  const { entries, commit } = await list(p)
  const before = cache(p)
  const byId = new Map(before.map((e) => [e.id, e]))
  const remoteIds = new Set(entries.filter((row) => row.key).map((row) => row.id))
  const localIds = new Set(entries.filter((row) => row.local).map((row) => row.id))
  ensure(before.every((e) => (e.key ? remoteIds.has(e.id) : localIds.has(e.id) || remoteIds.has(e.id))))
  const next: Entry[] = []
  const names = new Set<string>()
  const changed: Verified[] = []
  const available = new Map<string, Verified>()
  const listings = new Map<string, Listing>()
  async function resolve({ id, key, local, listing: remoteListing }: Sources["entries"][number]) {
    const t = moduleTarget(id)
    const old = latest(p, t),
      hint = byId.get(id)
    let v: Verified | undefined
    if (key)
      v = old && hint?.key === key && hint.hash === old.hash ? old : verify(p, t, await fetchSigned(p, t, commit))
    const remote = v
    if (local) v = await fromFolder(p, t, v)
    ensure(v)
    if (old) checkAdvance(old, v)
    const path = "modules/" + id + "/listing.json"
    const useLocal = local && v !== remote && localFile(path)
    let listing: SignedListing | undefined
    if (useLocal || (remoteListing && v.hash === remote?.hash)) {
      try {
        const saved = !useLocal && hint?.key === key && hint?.hash === v.hash && hint.listing
        const raw = saved || parse(p, await read(useLocal ? { repository: "" } : p, path, commit))
        listing = verifyListing(p, id, raw)
      } catch {
        // 검색 정보만 손상된 경우에도 서명된 모듈을 관리할 수 있다.
      }
    }
    return { entry: { id, key, hash: v.hash, listing }, v, changed: v.hash !== old?.hash }
  }
  // 모듈별 네트워크 대기 시간을 겹치되 요청 수와 결과 순서를 제한한다.
  for (let start = 0; start < entries.length; start += 3) {
    const batch = await Promise.all(entries.slice(start, start + 3).map(resolve))
    for (const { entry, v, changed: newer } of batch) {
      // Mac에서 공유한 한글 이름은 자모가 분리된 형태로 저장될 수도 있다.
      const name = v.descriptor.manifest.name.normalize("NFC").toLowerCase()
      ensure(!names.has(name))
      names.add(name)
      if (newer) changed.push(v)
      available.set(entry.id, v)
      if (entry.listing) listings.set(entry.id, entry.listing)
      next.push(entry)
    }
  }
  // 잘못된 항목이나 부분 응답이 있으면 정상 캐시를 유지한다.
  admin.change(() => {
    ensure(JSON.stringify(cache(p)) === JSON.stringify(before), "BUSY")
    for (const v of changed) {
      const t = v.descriptor.manifest
      transaction(p, t, () => remember(p, t, v), true)
    }
    if (JSON.stringify(before) !== JSON.stringify(next)) putJson(p, cachePath, next)
  })
  if (result) Object.assign(result, { available, listings })
  return commit
}
export async function checkManager(admin: Admin, commit?: string) {
  const p = admin.platform
  let v = verify(p, MANAGER, await fetchSigned(p, MANAGER, commit))
  if (p.repository && localFile("manager/descriptor.json"))
    v = await fromFolder(p, MANAGER, v)
  transaction(p, MANAGER, (tx) => {
    expectState(tx.state, admin.session)
    remember(p, MANAGER, v)
  })
}
