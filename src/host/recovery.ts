import { MANAGER as target, type Platform, type State } from "../contracts/package.ts"
import { fetchSigned, githubCommit } from "../platform/transport.ts"
import { choose, confirm, show } from "../sdk/ui/dialogs.ts"
import { approval, install } from "../packages/installer.ts"
import { remember, restore, repairCandidate } from "../packages/activate.ts"
import { CutzError } from "../packages/errors.ts"
import { expectState, fingerprint, releaseStaleLock, resetBroken, transaction } from "../packages/state.ts"
import { installed, verify } from "../packages/verify.ts"

// 입력 없이 직접 연 경우에만 Manager를 복구한다. 모듈 저장소와 목록은 열지 않는다.
export async function recover(p: Platform, session?: State) {
  let state: State
  try {
    state = transaction(p, target, (tx) => tx.state)
  } catch (e) {
    if (session) throw e
    if (e instanceof CutzError && e.code === "BUSY") {
      const lock = p.storage.read("manager/state.lock")
      if (lock && (await confirm("Manager 잠금", "다른 실행을 모두 종료한 뒤에만 해제하세요.", "잠금 해제", true)))
        releaseStaleLock(p, "manager/", lock)
      return false
    }
    const stamp = fingerprint(p, target)
    if (!(await confirm("Manager 상태 복구", "읽을 수 없는 상태를 별도 보관하고 다시 설치할까요?", "복구", true)))
      return false
    resetBroken(p, target, stamp)
    state = transaction(p, target, (tx) => tx.state)
  }
  if (session) expectState(state, session)
  if (state.current) {
    const actions = ["최신 버전 설치"]
    if (state.previous) actions.push("이전 버전 복원")
    actions.push("같은 버전 재설치")
    const action = actions[await choose("Manager 복구", "복구 방법을 선택하세요.", actions)]
    if (!action) return false
    if (action === "이전 버전 복원") {
      const v = installed(p, target, state.previous!)
      if (!(await confirm(action, approval(p, v), "복원"))) return false
      restore(p, target, state)
      return true
    }
    if (action === "같은 버전 재설치") {
      const v = repairCandidate(p, target, state.current)
      if (!(await confirm(action, approval(p, v), "재설치"))) return false
      await install(p, target, state, v, (work) => work(), true)
      return true
    }
  }
  const commit = p.repository ? await githubCommit(p) : undefined
  const v = verify(p, target, await fetchSigned(p, target, commit))
  transaction(p, target, (tx) => {
    expectState(tx.state, state)
    remember(p, target, v)
  })
  if (!(await confirm("Manager 설치", approval(p, v), "설치"))) return false
  await install(p, target, state, v, (work) => work(), state.current?.descriptorHash === v.hash)
  return true
}
