import type { InstalledFile, InstallState, PendingDelete, Platform } from "./contracts.ts"
import { digest } from "./crypto.ts"
import { ensure } from "./errors.ts"
import { locked, putJson, readJson } from "./io.ts"
import { checkFile, highest, metadata } from "./registry.ts"
import { installedSettings } from "./settings.ts"
import { isHash, isId, isUUID, positive, record, version } from "./validation.ts"

const CURRENT = "state.json"
const BACKUP = "state.previous.json"
const DELETE = "delete.pending.json"

export function emptyState(): InstallState {
  return {
    schema: 1,
    generation: 0,
    latestVerified: null,
    manager: null,
    modules: Object.create(null),
    retainedSettings: Object.create(null),
  }
}

function refValid(x: unknown): x is InstalledFile {
  return (
    record(x) &&
    version(x.version) &&
    positive(x.revision) &&
    isHash(x.sha256) &&
    (x.moduleRef === undefined || isHash(x.moduleRef)) &&
    isUUID(x.installId) &&
    (x.settingsId === undefined || isUUID(x.settingsId))
  )
}

function historyValid(x: unknown) {
  return record(x) && refValid(x.current) && (x.previous === undefined || refValid(x.previous))
}

function validate(s: unknown): asserts s is InstallState {
  ensure(record(s) && s.schema === 1 && (s.generation === 0 || positive(s.generation)))
  const latest = s.latestVerified
  ensure(latest === null || (record(latest) && positive(latest.revision) && isHash(latest.sha256)))
  ensure(s.manager === null || historyValid(s.manager))
  ensure(!s.manager || (latest !== null && positive(s.generation)))
  ensure(record(s.modules) && record(s.retainedSettings))
  if (s.moduleIndex !== undefined) {
    ensure(record(s.moduleIndex))
    for (const [id, entry] of Object.entries(s.moduleIndex)) {
      ensure(isId(id) && record(entry) && isHash(entry.sha256) && version(entry.version))
      ensure(typeof entry.key === "string" && entry.key.length <= 160)
    }
  }
  ensure(s.manager || Object.keys(s.modules).length === 0)
  for (const [id, item] of Object.entries(s.modules)) ensure(isId(id) && historyValid(item))
  for (const [id, key] of Object.entries(s.retainedSettings)) ensure(isId(id) && isUUID(key))
  if (s.shortcuts !== undefined) {
    ensure(record(s.shortcuts))
    for (const [id, status] of Object.entries(s.shortcuts)) {
      ensure(isId(id) && record(status))
      ensure(status.found === undefined || typeof status.found === "boolean")
      for (const file of [status.current, status.previous, status.pending]) {
        if (file !== undefined) {
          ensure(record(file) && isHash(file.sha256) && version(file.version) && positive(file.revision))
          ensure(file.moduleRef === undefined || isHash(file.moduleRef))
        }
      }
    }
  }
}

function snapshot(p: Platform, file: string): InstallState | undefined {
  try {
    const state = readJson(p, file)
    validate(state)
    if (state.moduleIndex) state.moduleIndex = Object.assign(Object.create(null), state.moduleIndex)
    state.modules = Object.assign(Object.create(null), state.modules)
    state.retainedSettings = Object.assign(Object.create(null), state.retainedSettings)
    if (state.shortcuts) state.shortcuts = Object.assign(Object.create(null), state.shortcuts)
    return state
  } catch {
    return undefined
  }
}

function pendingDelete(p: Platform): PendingDelete | undefined {
  const value = readJson(p, DELETE)
  if (value === undefined) return
  ensure(
    record(value) &&
      isId(value.id) &&
      isUUID(value.installId) &&
      positive(value.generation) &&
      typeof value.deleteSettings === "boolean" &&
      typeof value.deleteSecrets === "boolean"
  )
  return {
    id: value.id,
    installId: value.installId,
    generation: value.generation,
    deleteSettings: value.deleteSettings,
    deleteSecrets: value.deleteSecrets,
  }
}

function load(p: Platform, pending?: PendingDelete): InstallState {
  const state = snapshot(p, CURRENT)
  if (state) return state
  const fallback = snapshot(p, BACKUP)
  if (!fallback) {
    ensure(
      !pending &&
        !p.storage.read(CURRENT) &&
        !p.storage.read(BACKUP) &&
        !p.storage.list("manager").length &&
        !p.storage.list("modules").length
    )
    return emptyState()
  }
  if (fallback.manager) checkFile(p, fallback.manager.current)
  for (const [id, history] of Object.entries(fallback.modules)) {
    if (pending?.id === id) continue
    checkFile(p, history.current, id)
    installedSettings(p, metadata(p, history.current, id), history.current)
  }
  const max = highest(p)
  if (max && max.revision > (fallback.latestVerified?.revision ?? 0)) fallback.latestVerified = max
  return fallback
}

export interface Transaction {
  state: InstallState
  expect(generation: number): void
  commit(mirror?: boolean): void
  remove(id: string, deleteSettings: boolean, deleteSecrets: boolean): void
}

// 삭제 기록을 지우기 전에 두 사본에서 대상이 사라지고 선택한 정리 작업이 끝나야 한다.
function finishDelete(p: Platform, state: InstallState, pending: PendingDelete, owner: () => void) {
  const { id, installId, generation, deleteSettings, deleteSecrets } = pending
  const current = state.modules[id]?.current
  if (current) {
    ensure(state.generation === generation && current.installId === installId)
    if (!deleteSettings && current.settingsId) state.retainedSettings[id] = current.settingsId
    else delete state.retainedSettings[id]
    delete state.modules[id]
    state.generation++
  }
  ensure(state.generation === generation + 1 && !state.modules[id])
  owner()
  putJson(p, CURRENT, state)
  putJson(p, BACKUP, state)
  owner()
  p.storage.remove(`modules/${id}`)
  if (deleteSettings) p.storage.remove(`settings/${id}`)
  if (deleteSecrets) p.apiKey(id).remove()
  p.storage.remove(DELETE)
}

export function transaction<T>(p: Platform, work: (tx: Transaction) => T, resume = false): T {
  return locked(p, (owner) => {
    const pending = pendingDelete(p)
    const state = load(p, pending)
    if (pending) {
      if (resume) finishDelete(p, state, pending, owner)
      else {
        const current = state.modules[pending.id]?.current
        ensure(
          current
            ? current.installId === pending.installId && state.generation === pending.generation
            : state.generation === pending.generation + 1
        )
        delete state.modules[pending.id]
      }
    }
    if ("loadedManager" in p) {
      const active = p.loadedManager as InstalledFile
      ensure(state.manager?.current.installId === active.installId, "BUSY")
    }
    const old = JSON.stringify(state)
    const generation = state.generation
    let finished = false
    const expect = (expected: number) => {
      owner()
      ensure(!finished && expected === generation && !p.storage.read(DELETE), "BUSY")
    }
    return work({
      state,
      expect,
      commit(mirror = false) {
        expect(generation)
        ensure(
          (snapshot(p, CURRENT) ?? snapshot(p, BACKUP))?.generation === generation || generation === 0,
          "BUSY"
        )
        finished = true
        const previous: InstallState = JSON.parse(old)
        state.generation = generation + 1
        validate(state)
        if (previous.manager && !mirror) putJson(p, BACKUP, previous)
        owner()
        putJson(p, CURRENT, state)
        if (mirror || !previous.manager) putJson(p, BACKUP, state)
      },
      remove(id, deleteSettings, deleteSecrets) {
        expect(generation)
        const current = state.modules[id]?.current
        ensure(current, "NOT_INSTALLED")
        finished = true
        const deletion = { id, installId: current.installId, generation, deleteSettings, deleteSecrets }
        putJson(p, DELETE, deletion)
        finishDelete(p, state, deletion, owner)
      },
    })
  })
}

export function currentState(p: Platform) {
  return transaction(p, (tx) => tx.state)
}

export function recoveryFingerprint(p: Platform) {
  return [CURRENT, BACKUP, DELETE]
    .map((file) => {
      const data = p.storage.read(file)
      return data ? digest(data) : "-"
    })
    .join("/")
}

// 손상된 두 사본은 사용자 승인 후 별도로 보존한다. 모듈을 추측해 자동 등록하지 않는다.
export function resetBrokenState(p: Platform, expected: string) {
  locked(p, (owner) => {
    ensure(expected === recoveryFingerprint(p), "BUSY")
    let readable = false
    try {
      const pending = pendingDelete(p)
      const existing = load(p, pending)
      const ref = pending && existing.modules[pending.id]?.current
      readable =
        !pending ||
        (ref
          ? ref.installId === pending.installId && existing.generation === pending.generation
          : existing.generation === pending.generation + 1)
    } catch {
      /* 상태 또는 삭제 기록을 읽지 못한 경우에만 초기화한다. */
    }
    ensure(
      !readable,
      "VERIFY_FAILED",
      "설치 상태가 유효합니다. 파일 접근 권한과 저장 공간을 확인하고 다시 시도하세요."
    )
    const dir = `recovery/${p.uuid()}`
    for (const file of [CURRENT, BACKUP, DELETE]) {
      const data = p.storage.read(file)
      if (data) {
        const copy = `${dir}/${file}`
        p.storage.write(copy, data)
        ensure(digest(p.storage.read(copy)!) === digest(data))
      }
    }
    const state = emptyState()
    state.latestVerified = highest(p)
    owner()
    putJson(p, CURRENT, state)
    putJson(p, BACKUP, state)
    p.storage.remove(DELETE)
  })
}

export function prune(p: Platform) {
  locked(p, (owner) => {
    ensure(!p.storage.read(DELETE), "BUSY")
    const keep = new Set<string>()
    for (const path of [CURRENT, BACKUP]) {
      const snapshotState = snapshot(p, path)
      ensure(snapshotState)
      for (const entry of [snapshotState.manager, ...Object.values(snapshotState.modules)]) {
        for (const ref of [entry?.current, entry?.previous]) {
          if (ref) {
            keep.add(ref.installId)
            if (ref.moduleRef) keep.add(ref.moduleRef)
            keep.add(String(ref.revision))
            if ("settingsId" in ref && typeof ref.settingsId === "string") keep.add(ref.settingsId)
          }
        }
      }
      if (snapshotState.latestVerified) keep.add(String(snapshotState.latestVerified.revision))
      for (const entry of Object.values(snapshotState.moduleIndex ?? {})) keep.add(entry.sha256)
      for (const status of Object.values(snapshotState.shortcuts ?? {})) {
        for (const file of [status.current, status.previous, status.pending]) {
          if (file) keep.add(String(file.revision))
          if (file?.moduleRef) keep.add(file.moduleRef)
        }
      }
      for (const id of Object.values(snapshotState.retainedSettings)) keep.add(id)
    }
    owner()
    const store = p.storage
    for (const base of [
      "manager",
      ...store
        .list("modules")
        .filter(isId)
        .map((id) => "modules/" + id),
    ]) {
      for (const v of store.list(base).filter(version)) {
        for (const id of store.list(base + "/" + v).filter(isUUID)) {
          if (!keep.has(id)) store.remove(`${base}/${v}/${id}`)
        }
      }
    }
    for (const id of store.list("settings").filter(isId)) {
      for (const file of store.list("settings/" + id)) {
        const token = file.replace(/\.json$/, "")
        if (isUUID(token) && !keep.has(token)) store.remove(`settings/${id}/${file}`)
      }
    }
    for (const rev of store.list("releases")) {
      if (/^[1-9]\d*$/.test(rev) && !keep.has(rev)) store.remove("releases/" + rev)
    }
    for (const hash of store.list("module-feed")) {
      if (isHash(hash) && !keep.has(hash)) store.remove("module-feed/" + hash)
    }
  })
}
