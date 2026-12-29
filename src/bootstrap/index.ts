import { legacyServices, upgradeBundled, upgradeLegacy } from "./upgrade.ts"
import type { ManagerMain, ManagerServices, Platform, RunResult } from "../core/contracts.ts"
import { CutzError, describe, ensure, failure, stepError } from "../core/errors.ts"
import { runModule } from "../core/runtime.ts"
import { checkFile, importFile, metadata } from "../core/registry.ts"
import { transaction } from "../core/state.ts"
import { parseRequest, record, requestId } from "../core/validation.ts"
import { recoverManager, setup } from "./recovery.ts"

function loadManager(p: Platform, manage: boolean) {
  return transaction(
    p,
    ({ state }) => {
      if (!state.manager) return undefined
      const current = state.manager.current
      const info = metadata(p, current)
      ensure(
        info.bootstrapApi === p.bootstrapApi,
        "INCOMPATIBLE",
        "Scriptable의 Cutz 시작 코드를 교체하거나 호환되는 Manager를 복원하세요."
      )
      // 사전 호출에서는 기존 무결성 검사를 유지하고 공통 실행 코드만 사용한다.
      const services: ManagerServices = {
        ...p,
        loadedManager: current,
        recoverManager: () => recoverManager(p),
      }
      if (!manage) {
        checkFile(p, current)
        return { services }
      }
      const exports = importFile(p, current)
      ensure(
        record(exports) && typeof exports.main === "function",
        "VERIFY_FAILED",
        "module.exports.main 함수가 없습니다."
      )
      return { main: exports.main as ManagerMain, services, legacy: !info.githubUpdates }
    },
    manage
  )
}

export async function bootstrap(value: unknown, p: Platform): Promise<RunResult | undefined> {
  let request
  try {
    request = parseRequest(value)
  } catch {
    return failure("INVALID_INPUT", requestId(value))
  }
  const manage = request.kind === "manage"
  try {
    let manager
    try {
      manager = loadManager(p, manage)
    } catch (error) {
      if (request.kind === "run") {
        return failure(error instanceof CutzError ? error.code : "VERIFY_FAILED", request.id)
      }
      if ((await recoverManager(p, error)) === "restart") {
        await p.ui.show("복구 완료", "Cutz를 다시 실행하세요.")
      }
      return undefined
    }
    if (!manager) {
      if (request.kind === "run") return failure("SETUP_REQUIRED", request.id)
      if (!(await setup(p))) return
      try {
        manager = loadManager(p, true)
        ensure(manager)
      } catch (error) {
        throw stepError("설치한 Manager 다시 열기", error)
      }
    }
    if (request.kind === "manage") {
      ensure(manager.main)
      let services = manager.services
      if (manager.legacy && p.source.devUpdates) {
        if (await upgradeLegacy(services)) return
        services = legacyServices(services)
      } else if (p.source.devUpdates?.bundledRegistry) {
        if (await upgradeBundled(services)) return
      }
      await manager.main(request, services)
      return undefined
    }
    return await runModule(request, manager.services)
  } catch (error) {
    if (request.kind === "run") return failure("RUN_FAILED", request.id)
    await p.ui.show("Cutz", describe(error))
    return undefined
  }
}
