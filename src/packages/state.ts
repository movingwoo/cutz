import type { Platform, Ref, State, Target } from "../contracts/package.ts"
import type { Dictionary } from "../contracts/request.ts"
import { dictionary, record } from "../sdk/validation.ts"
import { ensure } from "./errors.ts"
import { digest } from "./crypto.ts"
import { isHash, isUUID, pathFor, positive, validKey, version } from "./format.ts"
import { locked, putJson, readJson, replace } from "./io.ts"
import { installed, settings } from "./verify.ts"

export const current = "state.json",
  backup = "state.previous.json",
  deletion = "delete.pending.json"
const validSettings = (x: Record<string, unknown>) =>
  (x.settingsId === undefined && x.settingsHash === undefined) || (isUUID(x.settingsId) && isHash(x.settingsHash))
function validRef(x: unknown) {
  return (
    record(x) &&
    isUUID(x.installId) &&
    positive(x.revision) &&
    version(x.version) &&
    isHash(x.sha256) &&
    isHash(x.descriptorHash) &&
    validSettings(x)
  )
}
function validate(v: unknown): asserts v is State {
  ensure(record(v) && (v.generation === 0 || positive(v.generation)))
  ensure(v.current === undefined || (positive(v.generation) && validRef(v.current)))
  ensure(v.previous === undefined || (v.current && validRef(v.previous)))
  ensure(v.retained === undefined || (!v.current && record(v.retained) && validSettings(v.retained)))
}
export function snapshot(p: Platform, path: string) {
  try {
    const s = readJson(p, path)
    validate(s)
    return s
  } catch {
    return undefined
  }
}
export function sameState(a: State, b: State) {
  return (
    a.generation === b.generation &&
    a.current?.installId === b.current?.installId &&
    a.current?.descriptorHash === b.current?.descriptorHash &&
    a.current?.settingsHash === b.current?.settingsHash
  )
}
export function expectState(a: State, b: State) {
  ensure(sameState(a, b), "BUSY")
}
export type DeleteOptions = { removeSettings: boolean; removeData: boolean; removeSecrets: boolean }
type Pending = DeleteOptions & { id: string; installId: string; generation: number; names: string[] }
function pending(p: Platform, t: Target) {
  const v = readJson(p, pathFor(t) + deletion)
  if (v === undefined) return
  ensure(
    t.kind === "module" &&
      record(v) &&
      v.id === t.id &&
      positive(v.generation) &&
      isUUID(v.installId) &&
      typeof v.removeData === "boolean" &&
      typeof v.removeSettings === "boolean" &&
      typeof v.removeSecrets === "boolean" &&
      Array.isArray(v.names) &&
      v.names.every(validKey),
  )
  return v as Pending
}

function read(p: Platform, t: Target, remove?: Pending): State {
  const root = pathFor(t)
  let s = snapshot(p, root + current)
  if (!s) {
    s = snapshot(p, root + backup)
    if (!s) {
      ensure(
        !remove &&
          !p.storage.read(root + current) &&
          !p.storage.read(root + backup) &&
          !p.storage.list(root + "installs").length,
      )
      return { generation: 0 }
    }
    if (s.current && !remove) {
      installed(p, t, s.current)
      settings(p, t, s.current)
    }
  }
  if (remove)
    ensure(
      s.current
        ? s.current.installId === remove.installId && s.generation === remove.generation
        : s.generation === remove.generation + 1,
    )
  return s
}

function write(p: Platform, root: string, old: State, next: State, mirror = false) {
  validate(next)
  if (!mirror && old.generation) putJson(p, root + backup, old)
  putJson(p, root + current, next)
  if (mirror || !old.generation) putJson(p, root + backup, next)
}

function finishDelete(p: Platform, t: Target, s: State, d: Pending, owner: () => void) {
  const root = pathFor(t)
  const next: State = { generation: d.generation + 1 }
  const old = s.current ?? s.retained
  if (!d.removeSettings && old?.settingsId)
    next.retained = { settingsId: old.settingsId, settingsHash: old.settingsHash }
  // 삭제 기록을 지우기 전에 두 사본에서 대상이 사라지고 선택한 정리 작업이 끝나야 한다.
  owner()
  write(p, root, s, next, true)
  owner()
  p.storage.remove(root + "installs")
  if (d.removeSettings) p.storage.remove(root + "settings")
  if (d.removeData) p.storage.remove(root + "data")
  if (d.removeSecrets) {
    for (const name of d.names) p.key(t.id, name).remove()
    p.storage.remove(root + "secrets.json")
  }
  p.storage.remove(deletionPath(t))
  return next
}
const deletionPath = (t: Target) => pathFor(t) + deletion
export type Transaction = {
  state: State
  commit(changes: Omit<State, "generation">, mirror?: boolean): State
  remove(options: DeleteOptions): void
}
export function transaction<T>(p: Platform, t: Target, work: (tx: Transaction) => T, resume = false): T {
  const root = pathFor(t)
  return locked(
    p,
    (owner) => {
      const d = pending(p, t)
      let state = read(p, t, d)
      if (d) {
        ensure(resume, "NOT_INSTALLED")
        state = finishDelete(p, t, state, d, owner)
      }
      let done = false
      function before() {
        owner()
        ensure(!done && !pending(p, t), "BUSY")
        // 첫 설치에서 방금 배치한 파일은 아직 상태에 연결되지 않았다.
        if (state.generation) expectState(read(p, t), state)
        else ensure(!p.storage.read(root + current) && !p.storage.read(root + backup), "BUSY")
        done = true
      }
      return work({
        state,
        commit(changes, mirror) {
          before()
          const next = { ...changes, generation: state.generation + 1 }
          write(p, root, state, next, mirror)
          const committed = snapshot(p, root + current)
          ensure(committed && sameState(committed, next))
          return committed
        },
        remove(options) {
          before()
          ensure(t.kind === "module" && state.current)
          const names = readJson(p, root + "secrets.json") ?? []
          ensure(Array.isArray(names) && names.every(validKey))
          const d = {
            ...options,
            id: t.id,
            installId: state.current.installId,
            generation: state.generation,
            names,
          }
          putJson(p, root + deletion, d)
          finishDelete(p, t, state, d, owner)
        },
      })
    },
    root,
  )
}

export function writeSettings(p: Platform, t: Target, values: Dictionary) {
  ensure(dictionary(values), "INVALID_INPUT")
  const data = p.encode(JSON.stringify(values))
  ensure(data.length <= 65536, "INVALID_INPUT")
  const settingsId = p.uuid()
  replace(p, pathFor(t) + "settings/" + settingsId + ".json", data)
  return { settingsId, settingsHash: digest(data) }
}

export function fingerprint(p: Platform, t: Target) {
  return [current, backup, deletion]
    .map((name) => {
      const bytes = p.storage.read(pathFor(t) + name)
      return bytes ? digest(bytes) : "-"
    })
    .join("/")
}
// 손상된 두 사본은 사용자 승인 후 별도로 보존한다. 모듈을 추측해 자동 등록하지 않는다.
export function resetBroken(p: Platform, t: Target, expected: string) {
  const root = pathFor(t)
  locked(
    p,
    (owner) => {
      ensure(fingerprint(p, t) === expected, "BUSY")
      let valid = false
      try {
        read(p, t, pending(p, t))
        valid = true
      } catch {
        /* 손상된 경우에만 진행 */
      }
      ensure(!valid)
      const dir = root + "recovery/" + p.uuid() + "/"
      for (const name of [current, backup, deletion]) {
        const data = p.storage.read(root + name)
        if (data) replace(p, dir + name, data)
      }
      owner()
      write(p, root, { generation: 0 }, { generation: 1 }, true)
      p.storage.remove(root + deletion)
    },
    root,
  )
}

export function releaseStaleLock(p: Platform, root: string, expected: Uint8Array) {
  const file = root + "state.lock"
  const bytes = p.storage.read(file)
  ensure(bytes && digest(bytes) === digest(expected), "BUSY")
  p.storage.remove(file)
}

export function prune(p: Platform, t: Target) {
  const root = pathFor(t)
  transaction(p, t, () => {
    const keep = new Set<string>()
    // 복구 사본을 읽을 수 없으면 참조를 추측해 파일을 지우지 않는다.
    const saved = root + "recovery"
    const folders = p.storage.list(saved).filter(isUUID).map(id => saved + "/" + id + "/")
    for (const dir of [root, ...folders]) {
      for (const name of [current, backup]) {
        const state = readJson(p, dir + name)
        if (dir !== root && state === undefined) continue
        validate(state)
        for (const r of [state.current, state.previous, state.retained]) {
          if (r && "installId" in r) keep.add(String(r.installId))
          if (r?.settingsId) keep.add(r.settingsId)
        }
      }
    }
    for (const folder of ["settings", "installs"]) {
      for (const name of p.storage.list(root + folder)) {
        if (folder === "settings" && !name.endsWith(".json")) continue
        const id = folder === "settings" ? name.slice(0, -5) : name
        if (isUUID(id) && !keep.has(id)) p.storage.remove(root + folder + "/" + name)
      }
    }
  })
}
