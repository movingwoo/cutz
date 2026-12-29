import type { Automation, Platform, RunRequest, RunResult } from "./contracts.ts"
import { CutzError, ensure, failure } from "./errors.ts"
import { importFile, metadata } from "./registry.ts"
import { installedSettings } from "./settings.ts"
import { transaction } from "./state.ts"
import { compatible, dictionary, record, validateInput } from "./validation.ts"
import { recordRun } from "../manager/logs.ts"

export async function runModule(
  request: RunRequest,
  p: Platform,
  expectedGeneration?: number
): Promise<RunResult> {
  const { id, input, source } = request
  let version: string | undefined
  let result: RunResult
  let running = false
  try {
    const { run, settings } = transaction(p, (tx) => {
      const state = tx.state
      if (expectedGeneration !== undefined) tx.expect(expectedGeneration)
      const ref = state.modules[id]?.current
      ensure(ref, "NOT_INSTALLED")
      version = ref.version
      const info = metadata(p, ref, id)
      ensure(state.manager, "SETUP_REQUIRED")
      const manager = metadata(p, state.manager.current)
      ensure(manager.bootstrapApi === p.bootstrapApi, "INCOMPATIBLE")
      compatible(manager, info)
      validateInput(info, input, source)
      const settings = installedSettings(p, info, ref)
      const exports = importFile(p, ref, id)
      ensure(record(exports) && typeof exports.run === "function")
      return { run: exports.run as Automation["run"], settings }
    })
    running = true
    const data = await run(input, { settings, apiKey: p.apiKey(id) })
    ensure(dictionary(data), "RUN_FAILED")
    result = { ok: true, id, version: version!, data }
  } catch (error) {
    result = running
      ? failure("RUN_FAILED", id)
      : error instanceof CutzError
        ? failure(error.code, id, error.message)
        : failure("VERIFY_FAILED", id)
  }
  recordRun(p, {
    time: new Date().toISOString(),
    id,
    version,
    ok: result.ok,
    ...(result.ok ? {} : { code: result.error.code }),
  })
  return result
}
