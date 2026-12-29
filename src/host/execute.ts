import type { Action } from "../contracts/module.ts"
import { moduleTarget, type Platform } from "../contracts/package.ts"
import type { Dictionary, RunResult } from "../contracts/request.ts"
import { CutzError, ensure, failure } from "../packages/errors.ts"
import { expectState, transaction, writeSettings } from "../packages/state.ts"
import { installed, load, settings } from "../packages/verify.ts"
import { dictionary, exact, record } from "../sdk/validation.ts"
import { immutable, runContext } from "./context.ts"
import { recordRun } from "./logs.ts"

function prepare(p: Platform, id: string) {
  const t = moduleTarget(id)
  return transaction(p, t, ({ state }) => {
    ensure(state.current, "NOT_INSTALLED")
    const { spec, signed, values } = load(p, t, state.current)
    ensure(spec)
    return { spec, state, manifest: signed.descriptor.manifest, values: immutable(values) }
  })
}
type Session = ReturnType<typeof prepare>
function log(p: Platform, id: string, version: string | undefined, result: RunResult) {
  recordRun(p, {
    time: new Date().toISOString(),
    id,
    version,
    ok: result.ok,
    ...(!result.ok && { code: result.error.code }),
  })
  return result
}
async function execute(p: Platform, s: Session, raw: Dictionary, afterUI: boolean): Promise<RunResult> {
  const { manifest: m, state, values, spec } = s
  const { id, version } = m
  let result: RunResult
  let running = false
  try {
    if (afterUI)
      transaction(p, m, (tx) => {
        expectState(tx.state, state)
        ensure(tx.state.current, "BUSY")
        installed(p, m, tx.state.current)
        settings(p, m, tx.state.current)
      })
    ensure(dictionary(raw), "INVALID_INPUT")
    running = true
    const input = spec.validate(immutable(raw))
    ensure(record(input) && typeof input.ok === "boolean", "RUN_FAILED")
    ensure(input.ok, "INVALID_INPUT")
    ensure(dictionary(input.value), "RUN_FAILED")
    const context = runContext(p, m, state, values)
    const data = await spec.run(immutable(input.value), context)
    ensure(dictionary(data), "RUN_FAILED")
    result = { ok: true, id, version, data }
  } catch (e) {
    result = failure(e instanceof CutzError ? e.code : running ? "RUN_FAILED" : "VERIFY_FAILED", id)
  }
  return log(p, id, version, result)
}
export async function runOnce(p: Platform, id: string, input: Dictionary): Promise<RunResult> {
  let session: Session
  try {
    session = prepare(p, id)
  } catch (e) {
    return log(p, id, undefined, failure(e instanceof CutzError ? e.code : "VERIFY_FAILED", id))
  }
  return execute(p, session, input, false)
}
export async function openInteractive(p: Platform, id: string) {
  const session = prepare(p, id)
  let sequence = 0,
    busy = false,
    closed = false
  let pending: Promise<RunResult> | undefined
  try {
    const exit = await session.spec.interactive({
      id,
      settings: session.values,
      async execute(raw: Dictionary, action: Action) {
        if (busy || closed || action?.sequence !== sequence + 1 || action.kind !== (sequence ? "retry" : "submit"))
          return failure("BUSY", id)
        busy = true
        sequence++
        try {
          pending = execute(p, session, raw, true)
          const result = await pending
          if (!result.ok) closed = true
          return result
        } finally {
          busy = false
        }
      },
    })
    ensure(exit && ["done", "failed", "cancelled"].includes(exit.kind), "RUN_FAILED")
    if (exit.kind === "failed") throw new CutzError(exit.error.code)
  } catch (e) {
    throw e instanceof CutzError ? e : new CutzError("RUN_FAILED")
  } finally {
    closed = true
    await pending
  }
}
export async function editSettings(p: Platform, id: string, guard: (work: () => void) => void = (work) => work()) {
  const s = prepare(p, id)
  ensure(s.spec.settings, "INVALID_INPUT")
  const exit = await s.spec.settings({ id, settings: s.values })
  if (exit.kind === "cancelled") return
  if (exit.kind === "failed") throw new CutzError(exit.error.code)
  ensure(exit.kind === "save" && exact(exit, ["kind", "value"]) && dictionary(exit.value), "RUN_FAILED")
  guard(() =>
    transaction(p, s.manifest, (tx) => {
      expectState(tx.state, s.state)
      const { current, previous } = tx.state
      ensure(current, "BUSY")
      installed(p, s.manifest, current)
      tx.commit({ current: { ...current, ...writeSettings(p, s.manifest, exit.value) }, previous })
    }),
  )
}
