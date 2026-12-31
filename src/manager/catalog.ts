import type { Admin } from "../contracts/manager.ts"
import { MANAGER, moduleTarget, type Platform, type Target, type Verified } from "../contracts/package.ts"
import { checkAdvance, verify } from "../packages/verify.ts"
import { latest, matchesLatest, remember } from "../packages/activate.ts"
import { isHash, isId } from "../packages/format.ts"
import { ensure } from "../packages/errors.ts"
import { parse, putJson, readJson } from "../packages/io.ts"
import { transaction, expectState } from "../packages/state.ts"
import { record } from "../sdk/validation.ts"
import { fetchSigned, githubCommit, localFile, read } from "../platform/transport.ts"
import { localModules, verifyCatalog, type Catalog, type SignedCatalog } from "./sources/catalog.ts"
import { verifyListing, type SignedListing, type Listing } from "./listing.ts"

export type { Catalog }
const cachePath = "catalog/signed.json"
const legacyPath = "catalog/modules.json"
type Entry = { id: string; key?: string; hash: string; listing?: SignedListing }
type Cache = { remote?: SignedCatalog; local: Entry[] }

// 1.0의 배열 캐시와 개발 폴더의 개별 서명도 계속 읽는다.
function cache(p: Platform): Cache {
  try {
    const value = readJson(p, cachePath) ?? readJson(p, legacyPath)
    const data = Array.isArray(value) ? { local: value } : value
    if (record(data) && Array.isArray(data.local) &&
        data.local.every(e => record(e) && isId(e.id) && isHash(e.hash))) return data as Cache
  } catch {
    /* 서명된 설명을 다시 조회한다. */
  }
  return { local: [] }
}

export function latestModule(p: Platform, id: string) {
  try {
    return latest(p, moduleTarget(id))
  } catch {
    // 한 항목의 손상이 다른 항목을 가리지 않는다.
    return undefined
  }
}

export function catalog(p: Platform, only?: Set<string>, listings?: Map<string, Listing>) {
  const result = new Map<string, Verified>()
  if (only && !listings) {
    for (const id of only) {
      const v = latestModule(p, id)
      if (v) result.set(id, v)
    }
    return result
  }
  const { remote, local } = cache(p)
  if (remote) {
    try {
      const data = verifyCatalog(p, remote)
      for (const [id, v] of data.available) {
        if (only && !only.has(id)) continue
        result.set(id, v)
        const listing = data.listings.get(id)
        if (listing) listings?.set(id, listing)
      }
    } catch {
      /* 손상된 통합 목록은 사용하지 않는다. 설치본과 동기화 항목은 별도로 확인한다. */
    }
  }
  for (const { id, listing } of local) {
    if (only && !only.has(id)) continue
    result.delete(id)
    listings?.delete(id)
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

async function localListing(p: Platform, id: string) {
  const path = "modules/" + id + "/listing.json"
  if (!localFile(path)) return
  try {
    return verifyListing(p, id, parse(p, await read({ repository: "" }, path)))
  } catch {
    // 검색 정보만 손상된 경우에도 서명된 모듈을 관리할 수 있다.
    return undefined
  }
}

async function prepareRefresh(p: Platform) {
  // 커밋 응답을 기다리는 동안 다른 조회가 저장한 목록도 동시 변경 검사에 포함한다.
  const before = cache(p)
  const commit = p.repository ? await githubCommit(p) : undefined
  return { before, commit }
}

export async function refresh(admin: Admin) {
  return refreshCatalog(admin, await prepareRefresh(admin.platform))
}

export async function checkUpdates(admin: Admin) {
  // 같은 커밋을 한 번만 조회한다. 한쪽 검증이 실패해도 다른 쪽의 결과를 기다린다.
  const source = await prepareRefresh(admin.platform)
  return Promise.allSettled([refreshCatalog(admin, source), checkManager(admin, source.commit)])
}

async function refreshCatalog(admin: Admin, { before, commit }: { before: Cache; commit?: string }) {
  const p = admin.platform
  const remote = commit ? parse(p, await read(p, "catalog.json", commit)) : undefined
  const data: Catalog = commit ? verifyCatalog(p, remote) : { available: new Map(), listings: new Map() }
  const { available, listings } = data
  const localIds = localModules()
  const localSet = new Set(localIds)
  ensure(before.local.every(e => available.has(e.id) || (!e.key && localSet.has(e.id))))
  const unchanged = !!before.remote && JSON.stringify(remote) === JSON.stringify(before.remote)
  const unchangedIds = new Set<string>()
  if (before.remote && !unchanged) {
    let previous
    try {
      previous = verifyCatalog(p, before.remote)
    } catch {
      /* 손상된 캐시를 새 서명본으로 복구한다. 최고 발행 기록은 아래에서 다시 검사한다. */
    }
    if (previous) {
      for (const [id, old] of previous.available) {
        const next = available.get(id)
        ensure(next)
        checkAdvance(old, next)
        if (old.hash === next.hash && old.signature.every((byte, i) => byte === next.signature[i]))
          unchangedIds.add(id)
      }
    }
  }

  const local: Entry[] = []
  async function resolve(id: string) {
    const upstream = available.get(id)
    const v = await fromFolder(p, moduleTarget(id), upstream)
    if (v === upstream) return
    return { id, v, listing: await localListing(p, id) }
  }
  // 모듈별 네트워크 대기 시간을 겹치되 요청 수와 결과 순서를 제한한다.
  for (let start = 0; start < localIds.length; start += 3) {
    for (const entry of await Promise.all(localIds.slice(start, start + 3).map(resolve))) {
      if (!entry) continue
      const { id, v, listing } = entry
      available.set(id, v)
      if (listing) listings.set(id, listing)
      else listings.delete(id)
      local.push({ id, hash: v.hash, listing })
    }
  }

  const names = new Set<string>()
  const changed: Verified[] = []
  for (const [id, v] of available) {
    const name = v.descriptor.manifest.name.normalize("NFC").toLowerCase()
    ensure(!names.has(name))
    names.add(name)
    const t = moduleTarget(id)
    if ((unchanged || unchangedIds.has(id)) && !localSet.has(id) && matchesLatest(p, t, v.hash)) continue
    const old = latest(p, t)
    if (old?.hash === v.hash) {
      ensure(old.signature.every((byte, i) => byte === v.signature[i]))
      continue
    }
    if (old) checkAdvance(old, v)
    // 모든 변경분의 개별 서명을 먼저 검사해 잘못된 목록이 일부만 반영되지 않게 한다.
    changed.push(verify(p, t, v))
  }
  // 잘못된 항목이나 부분 응답이 있으면 정상 캐시를 유지한다.
  const next = { remote, local }
  admin.change(() => {
    ensure(JSON.stringify(cache(p)) === JSON.stringify(before), "BUSY")
    for (const v of changed) {
      const t = v.descriptor.manifest
      transaction(p, t, () => remember(p, t, v), true)
    }
    if (JSON.stringify(before) !== JSON.stringify(next)) putJson(p, cachePath, next)
  })
  return data
}

async function checkManager(admin: Admin, commit: string | undefined) {
  const p = admin.platform
  let v = verify(p, MANAGER, await fetchSigned(p, MANAGER, commit))
  if (p.repository && localFile("manager/descriptor.json"))
    v = await fromFolder(p, MANAGER, v)
  transaction(p, MANAGER, (tx) => {
    expectState(tx.state, admin.session)
    remember(p, MANAGER, v)
  })
}
