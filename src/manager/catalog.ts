import type { Admin } from "../contracts/manager.ts"
import { MANAGER, moduleTarget, type Platform, type Target, type Verified } from "../contracts/package.ts"
import { checkAdvance, verify } from "../packages/verify.ts"
import { latest, remember } from "../packages/activate.ts"
import { isHash, isId } from "../packages/format.ts"
import { ensure } from "../packages/errors.ts"
import { putJson, readJson } from "../packages/io.ts"
import { transaction, expectState } from "../packages/state.ts"
import { record } from "../sdk/validation.ts"
import { fetchSigned, localFile } from "../platform/transport.ts"
import { list } from "./sources/catalog.ts"

const cachePath = "catalog/modules.json"
type Entry = { id: string; key?: string; hash: string }
function cache(p: Platform): Entry[] {
  try {
    const v = readJson(p, cachePath)
    if (Array.isArray(v) && v.every((e) => record(e) && isId(e.id) && isHash(e.hash))) return v
  } catch {
    /* 서명된 설명을 다시 조회한다. */
  }
  return []
}
export function catalog(p: Platform) {
  const result = new Map<string, Verified>()
  for (const { id } of cache(p)) {
    try {
      const v = latest(p, moduleTarget(id))
      if (v) result.set(id, v)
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

export async function refresh(admin: Admin) {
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
  for (const { id, key, local } of entries) {
    const t = moduleTarget(id)
    const old = latest(p, t),
      hint = byId.get(id)
    let v
    if (key)
      v = old && hint?.key === key && hint.hash === old.hash ? old : verify(p, t, await fetchSigned(p, t, commit))
    if (local) v = await fromFolder(p, t, v)
    ensure(v)
    if (old) checkAdvance(old, v)
    // Mac에서 공유한 한글 이름은 자모가 분리된 형태로 저장될 수도 있다.
    const name = v.descriptor.manifest.name.normalize("NFC").toLowerCase()
    ensure(!names.has(name))
    names.add(name)
    if (v.hash !== old?.hash) changed.push(v)
    next.push({ id, key, hash: v.hash })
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
