import type {
  Dictionary,
  InstalledModule,
  InstallState,
  ManagerInfo,
  ModuleInfo,
  Platform,
  Registry,
  SignedRegistry,
} from "./contracts.ts"
import { checkRevision } from "./catalog.ts"
import { ensure, stepError } from "./errors.ts"
import { cached, filePath, findItem, importFile, inspect, managerUpdate, metadata, moduleUpdate, saveRegistry } from "./registry.ts"
import { digest, verifyFile } from "./crypto.ts"
import { compatible, compare, record } from "./validation.ts"
import { installedSettings, writeSettings } from "./settings.ts"
import { transaction } from "./state.ts"
import { withModule } from "./module-feed.ts"

export function checkCompatibility(p: Platform, state: InstallState, item: ManagerInfo | ModuleInfo) {
  if ("id" in item) {
    ensure(state.manager, "SETUP_REQUIRED")
    compatible(metadata(p, state.manager.current), item)
  } else {
    ensure(
      item.bootstrapApi === p.bootstrapApi,
      "INCOMPATIBLE",
      `시작 코드 API ${item.bootstrapApi}이 필요합니다. Scriptable의 Cutz 시작 코드를 교체하세요.`
    )
    for (const [id, mod] of Object.entries(state.modules)) compatible(item, metadata(p, mod.current, id))
  }
}

function verifiedExports(p: Platform, ref: InstalledModule, id?: string) {
  const exports = importFile(p, ref, id)
  const member = id ? "run" : "main"
  ensure(record(exports), "VERIFY_FAILED", "importModule()이 객체를 반환하지 않았습니다.")
  ensure(typeof exports[member] === "function", "VERIFY_FAILED", `module.exports.${member} 함수가 없습니다.`)
  if (id) installedSettings(p, metadata(p, ref, id), ref)
}

function healthy(p: Platform, ref: InstalledModule, id?: string) {
  try {
    verifiedExports(p, ref, id)
    return true
  } catch {
    return false
  }
}

export function describeInstall(p: Platform, state: InstallState, item: ManagerInfo | ModuleInfo) {
  const current = "id" in item ? state.modules[item.id]?.current : state.manager?.current
  const lines = [
    p.origin,
    `현재 버전  ${current?.version ?? "미설치"}`,
    `설치 버전  ${item.version}`,
    item.changes,
  ]
  if (current && item.version === current.version && item.sha256 !== current.sha256) {
    lines.splice(3, 0, `파일  ${current.sha256.slice(0, 8)} / ${item.sha256.slice(0, 8)}`)
  }
  if ("id" in item) {
    let old: ModuleInfo | undefined
    if (current) {
      try {
        old = metadata(p, current, item.id)
      } catch {
        /* 손상된 설치본은 새 조건을 모두 표시한다. */
      }
    }
    lines.push(item.description)
    for (const [key, label] of [
      ["requiredApps", "필요한 앱"],
      ["permissions", "권한"],
      ["networkHosts", "통신 대상"],
    ] as const) {
      const values = item[key]
      lines.push(`${label}  ${values.join(", ") || "없음"}`)
      const added = values.filter((v) => !old?.[key].includes(v))
      if (current && added.length) lines.push(`새 ${label}  ${added.join(", ")}`)
    }
    lines.push(`Manager ${item.minManager} 이상 · 모듈 API ${item.api}`)
  }
  return lines.join("\n")
}

export interface InstallPlan {
  generation: number
  registry: Registry
  id?: string
  settings?: Dictionary
  repair?: boolean
  // 기존 Manager는 GitHub 개발 목록을 읽지 못한다. 최초 전환 시에만 목록과 Manager를 함께 적용한다.
  transition?: SignedRegistry
}

function approvedBase(p: Platform, state: InstallState, plan: InstallPlan) {
  const { transition, registry, id, repair } = plan
  const latest = state.latestVerified
  ensure(latest)
  if (transition) {
    ensure(!id && !repair && state.manager && !metadata(p, state.manager.current).githubUpdates)
    const base = inspect(p, transition)
    ensure(base.devUpdate && base.revision === registry.revision)
    checkRevision(state, base, digest(transition.registry))
    return base
  }
  const old = id ? state.modules[id] : state.manager
  ensure(registry.revision === latest.revision || (repair && old?.current.revision === registry.revision))
  return cached(p, registry.revision, registry.revision === latest.revision ? latest.sha256 : undefined)
}

function validatePlan(p: Platform, state: InstallState, plan: InstallPlan) {
  const { registry, id, repair } = plan
  const old = id ? state.modules[id] : state.manager
  const base = approvedBase(p, state, plan)
  const item = id ? findItem(registry, id) : registry.manager
  const repairing = repair && old?.current.version === item.version && old.current.revision === registry.revision
  let moduleRef: string | undefined
  if (id && base.moduleFeed) moduleRef = repairing ? old?.current.moduleRef : state.moduleIndex?.[id]?.sha256
  const trusted = id ? withModule(p, base, id, moduleRef) : base
  const target = id ? findItem(trusted, id) : trusted.manager
  ensure(trusted.tag === registry.tag && JSON.stringify(item) === JSON.stringify(target))
  checkCompatibility(p, state, target)
  const update = old && ("id" in target
    ? moduleUpdate(p, trusted, target, old.current)
    : managerUpdate(p, trusted, old.current))
  const same = old?.current.version === target.version && !update
  if (old) {
    ensure(
      same
        ? repair && old.current.sha256 === target.sha256
        : update || compare(target.version, old.current.version) > 0,
      "INCOMPATIBLE",
      "같은 버전은 복구에서 재설치할 수 있습니다. 이전 버전은 복원을 이용하세요."
    )
  }
  return { trusted, target, same, old, moduleRef }
}

// 승인한 목록의 태그를 유지한다. 내려받은 동안 상태가 바뀌면 이전 승인을 사용하지 않는다.
export async function install(p: Platform, plan: InstallPlan) {
  const { id, generation } = plan
  let step = "승인한 목록 확인"
  let dir: string | undefined
  try {
    const { trusted: approved, target: item, moduleRef } = transaction(p, (tx) => {
      tx.expect(generation)
      return validatePlan(p, tx.state, plan)
    })
    step = "배포 파일 읽기"
    let data: Uint8Array | undefined
    if (approved.devUpdate) data = await p.source.devUpdates?.readAsset(approved.tag, item)
    else if (moduleRef) data = await p.source.modules?.readAsset(item.asset)
    else data = await p.source.readAsset(approved.tag, item.asset, item.sha256)
    step = "배포 파일 검증"
    verifyFile(data, item)
    step = "임시 파일 저장"
    dir = `staging/${p.uuid()}`
    const temp = dir + "/asset"
    p.storage.write(temp, data)
    step = "임시 파일 검증"
    verifyFile(p.storage.read(temp), item)
    step = "설치 상태 재확인"
    transaction(p, (tx) => {
      tx.expect(generation)
      const state = tx.state
      const { trusted, target, same, old } = validatePlan(p, state, plan)
      ensure(approved.tag === trusted.tag && item.sha256 === target.sha256)
      step = "설치 경로 생성"
      const ref: InstalledModule = {
        version: item.version,
        revision: trusted.revision,
        installId: p.uuid(),
        sha256: item.sha256,
        ...(moduleRef ? { moduleRef } : {}),
      }
      const path = filePath(ref, id)
      ensure(!p.storage.read(path), "VERIFY_FAILED", "설치 경로에 파일이 이미 있습니다.")
      step = "실행 파일 이동"
      p.storage.move(temp, path)
      step = "이동한 파일 검증"
      verifyFile(p.storage.read(path), target)
      if (plan.transition) {
        saveRegistry(p, plan.transition, trusted.revision)
        state.latestVerified = { revision: trusted.revision, sha256: digest(plan.transition.registry) }
      }
      if ("id" in target) {
        step = "모듈 설정 저장"
        const saved = same && old?.current && "settingsId" in old.current ? old.current.settingsId : undefined
        if (typeof saved === "string") ref.settingsId = saved
        else ref.settingsId = writeSettings(p, target, plan.settings ?? {})
      }
      step = "실행 파일 불러오기"
      verifiedExports(p, ref, id)
      step = "이전 버전 확인"
      const oldOk = old && !same && healthy(p, old.current, id)
      const previous = oldOk
        ? old.current
        : old?.previous && healthy(p, old.previous, id)
          ? old.previous
          : undefined
      const history = { current: ref, previous }
      if (id) {
        state.modules[id] = history
        delete state.retainedSettings[id]
      } else {
        state.manager = history
      }
      step = "설치 상태 저장"
      tx.commit(Boolean(old && !oldOk))
      step = "잠금 해제"
    })
  } catch (error) {
    throw stepError(`${id ?? "Manager"} · ${plan.registry.tag} · ${step}`, error)
  } finally {
    if (dir) p.storage.remove(dir)
  }
}

export function restore(p: Platform, generation: number, id?: string) {
  transaction(p, (tx) => {
    tx.expect(generation)
    const state = tx.state
    const history = id ? state.modules[id] : state.manager
    const ref = history?.previous
    ensure(history && ref, "VERIFY_FAILED", "복원할 직전 버전이 없습니다.")
    const item = id ? metadata(p, ref, id) : metadata(p, ref)
    checkCompatibility(p, state, item)
    verifiedExports(p, ref, id)
    const previous = healthy(p, history.current, id) ? history.current : undefined
    if (id) state.modules[id] = { current: ref, previous }
    else state.manager = { current: ref, previous }
    tx.commit(!previous)
  })
}
