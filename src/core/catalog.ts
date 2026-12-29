import type { InstallState, Platform, Registry } from "./contracts.ts"
import { digest } from "./crypto.ts"
import { ensure } from "./errors.ts"
import { cached, fetchRegistry, inspect, saveRegistry } from "./registry.ts"
import { currentState, transaction } from "./state.ts"
import { fetchModules, withModules } from "./module-feed.ts"
import { shortcutList, usesTemplate } from "./shortcut-list.ts"

export function catalog(p: Platform, state: InstallState) {
  const latest = state.latestVerified
  return latest ? withModules(p, cached(p, latest.revision, latest.sha256), state.moduleIndex) : undefined
}

export function checkRevision(state: InstallState, data: Registry, sha256: string) {
  const { latestVerified: last, manager, modules } = state
  if (last) {
    ensure(
      data.revision > last.revision || (data.revision === last.revision && sha256 === last.sha256),
      "VERIFY_FAILED",
      "이전 목록이거나 같은 배포 번호로 내용이 달라졌습니다."
    )
  }
  for (const [item, history] of [
    [data.manager, manager] as const,
    ...data.modules.map((item) => [item, modules[item.id]] as const),
  ]) {
    for (const ref of [history?.current, history?.previous]) {
      if (ref?.version === item.version && !data.devUpdate && !(data.moduleBase && "id" in item))
        ensure(ref.sha256 === item.sha256, "VERIFY_FAILED", "같은 버전으로 다른 파일이 배포되었습니다.")
    }
  }
  for (const item of shortcutList(data)) {
    const history = state.shortcuts?.[item.id]
    const original = data.devUpdate && data.coreTemplate && usesTemplate(item)
      ? data.shortcuts?.find(s => s.kind === "template") : undefined
    for (const file of [history?.current, history?.previous, history?.pending]) {
      if (file?.version === item.version)
        ensure(file.sha256 === item.sha256 || file.sha256 === original?.sha256,
          "VERIFY_FAILED", "같은 버전으로 다른 단축어가 배포되었습니다.")
    }
  }
}

// 관리 화면을 열 때만 설치본에 포함된 더 최신의 서명 목록을 반영한다. JS 설치와 추가 확인은 별도다.
export function refreshBundled(p: Platform) {
  const raw = p.source.devUpdates?.bundledRegistry?.()
  if (!raw) return
  const data = inspect(p, raw)
  ensure(data.devUpdate === 1)
  const sha256 = digest(raw.registry)
  return transaction(p, tx => {
    const latest = tx.state.latestVerified
    if (latest && latest.revision > data.revision) return
    checkRevision(tx.state, data, sha256)
    if (latest?.revision === data.revision) return
    tx.expect(tx.state.generation)
    saveRegistry(p, raw, data.revision)
    tx.state.latestVerified = { revision: data.revision, sha256 }
    tx.commit()
    return data
  })
}

export async function refreshModules(p: Platform): Promise<Registry> {
  const state = currentState(p)
  const latest = state.latestVerified
  if (!latest || !p.source.modules) return refresh(p)
  const base = cached(p, latest.revision, latest.sha256)
  if (!base.moduleFeed) return refresh(p)
  const feed = await fetchModules(p, state, base)
  return transaction(p, (tx) => {
    tx.expect(feed.generation)
    tx.state.moduleIndex = feed.save()
    if (feed.changed) tx.commit()
    return feed.registry
  })
}

export async function refresh(p: Platform, github = false): Promise<Registry> {
  const source = github && p.source.devUpdates
  const { raw, data: base } = await fetchRegistry(p, source || p.source)
  if (source) ensure(base.devUpdate === 1)
  const feed = base.moduleFeed ? await fetchModules(p, currentState(p), base) : undefined
  const data = feed?.registry ?? base
  const sha256 = digest(raw.registry)
  return transaction(p, (tx) => {
    if (feed) tx.expect(feed.generation)
    checkRevision(tx.state, data, sha256)
    if (feed) tx.state.moduleIndex = feed.save()
    const last = tx.state.latestVerified
    let needsBase = last?.revision !== data.revision
    if (last?.revision === data.revision) {
      try {
        cached(p, last.revision, last.sha256)
        if (!feed?.changed) return data
      } catch {
        // 손상된 캐시는 같은 서명과 내용이 확인된 배포본으로만 복구한다.
        needsBase = true
      }
    }
    tx.expect(tx.state.generation)
    if (needsBase) saveRegistry(p, raw, data.revision)
    tx.state.latestVerified = { revision: data.revision, sha256 }
    tx.commit()
    return data
  })
}
