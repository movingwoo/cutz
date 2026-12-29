import type { Platform } from "../core/contracts.ts"
import { refresh } from "../core/catalog.ts"
import { digest } from "../core/crypto.ts"
import { CutzError, describe, ensure } from "../core/errors.ts"
import { checkCompatibility, describeInstall, install, restore } from "../core/installation.ts"
import { LOCK, parse } from "../core/io.ts"
import { cached } from "../core/registry.ts"
import { currentState, recoveryFingerprint, resetBrokenState, transaction } from "../core/state.ts"
import { record } from "../core/validation.ts"

export async function setup(p: Platform): Promise<boolean> {
  const registry = await refresh(p)
  const state = currentState(p)
  ensure(!state.manager, "BUSY")
  checkCompatibility(p, state, registry.manager)
  const approved = await p.ui.confirm("Cutz 시작하기", describeInstall(p, state, registry.manager), "Manager 설치")
  if (!approved) return false
  await install(p, { generation: state.generation, registry })
  return true
}

async function unlock(p: Platform, bytes: Uint8Array) {
  let details = "잠금 정보를 읽을 수 없습니다."
  try {
    const lock = parse(p, bytes)
    if (record(lock) && typeof lock.time === "string") details = `잠금 시각  ${lock.time}`
  } catch {
    /* 손상된 잠금도 원본을 비교한 뒤 해제한다. */
  }
  const confirmed = await p.ui.confirm(
    "저장소 사용 중",
    details + "\n다른 Cutz 실행이 끝난 뒤 다시 시도하세요. 모두 종료해도 계속 잠겨 있을 때만 해제하세요.",
    "잠금 해제",
    true
  )
  if (!confirmed) return false
  const now = p.storage.read(LOCK)
  ensure(now && digest(now) === digest(bytes), "BUSY")
  p.storage.remove(LOCK)
  transaction(p, () => {}, true)
  return true
}

export async function recoverManager(p: Platform, reason?: unknown): Promise<"cancelled" | "restart"> {
  const ui = p.ui
  const lock = p.storage.read(LOCK)
  if (lock) return (await unlock(p, lock)) ? "restart" : "cancelled"
  let state
  try {
    state = transaction(p, (tx) => tx.state, true)
  } catch (error) {
    if (error instanceof CutzError && error.code === "BUSY") throw error
    const fingerprint = recoveryFingerprint(p)
    if (
      !(await ui.confirm(
        "설치 상태 복구",
        "설치 상태 또는 미완료 삭제 기록을 읽을 수 없습니다. 상태 파일을 별도 보관하고 설치 목록을 초기화할까요? Manager와 모듈을 다시 설치해야 합니다. Keychain 값은 유지됩니다.",
        "상태 초기화",
        true
      ))
    )
      return "cancelled"
    resetBrokenState(p, fingerprint)
    return "restart"
  }
  if (!state.manager) return (await setup(p)) ? "restart" : "cancelled"
  const { current, previous } = state.manager
  const choices = ["같은 버전 재설치", "최신 배포본에서 설치", "단축어 교체 안내"]
  if (previous) choices.push(`직전 버전 복원 · ${previous.version}`)
  if (reason && p.importReleases) choices.push("개발 파일 가져오기")
  const choice = await ui.choose(
    "Manager 복구",
    [`현재 버전  ${current.version}`, reason ? describe(reason) : ""].filter(Boolean).join("\n"),
    choices
  )
  if (choice < 0) return "cancelled"
  if (choice === 2) {
    await ui.show(
      "단축어 교체",
      `${p.origin}\nREADME에서 해당 빌드의 시작 코드를 확인하고 Scriptable에 저장하세요. 실행 동작이 바뀌었다면 Cutz Manager.shortcut도 다시 추가하세요.`
    )
    return "cancelled"
  }
  if (choices[choice] === "개발 파일 가져오기") {
    if (await p.importReleases?.()) await refresh(p)
    return "cancelled"
  }
  if (choice === 3) {
    if (!(await ui.confirm("Manager 복원", `${previous!.version} 버전으로 복원할까요?`, "복원")))
      return "cancelled"
    restore(p, state.generation)
  } else {
    const registry = choice === 0 ? cached(p, current.revision) : await refresh(p, true)
    const fresh = currentState(p)
    ensure(fresh.manager?.current.installId === current.installId, "BUSY")
    checkCompatibility(p, fresh, registry.manager)
    if (!(await ui.confirm("Manager 설치", describeInstall(p, fresh, registry.manager), "설치")))
      return "cancelled"
    await install(p, { registry, generation: fresh.generation, repair: true })
  }
  return "restart"
}
