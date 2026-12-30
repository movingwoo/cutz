import type { Admin } from "../contracts/manager.ts"
import type { State, Verified } from "../contracts/package.ts"
import { moduleTarget } from "../contracts/package.ts"
import { ensure } from "../packages/errors.ts"
import { approval, install } from "../packages/installer.ts"
import { installed, settings } from "../packages/verify.ts"
import { matchesLatest, repairCandidate, restore } from "../packages/activate.ts"
import { expectState, transaction } from "../packages/state.ts"
import { choose, confirm, show } from "../sdk/ui/dialogs.ts"

export async function approve(admin: Admin, state: State, v: Verified, repair = false) {
  const p = admin.platform,
    m = v.descriptor.manifest
  if (!repair) ensure(matchesLatest(p, m, v.hash), "BUSY")
  const first = m.kind === "module" ? "연동" : "설치"
  const label = repair ? "재설치" : state.current ? "업데이트" : first
  let old
  if (state.current) {
    try {
      old = installed(p, m, state.current)
    } catch {
      /* 손상본은 모든 권한을 다시 확인한다. */
    }
  }
  if (!(await confirm(m.name, approval(p, v, old), label))) return false
  let reuse = false
  if (state.retained && v.descriptor.hasSettings) {
    const choice = await choose(m.name, "이 기기에 보관한 설정이 있습니다.", ["기존 설정 사용", "기본값 사용"])
    if (choice < 0) return false
    reuse = choice === 0
  }
  let resetSettings = false
  const saved = state.current ?? (reuse ? state.retained : undefined)
  if (saved?.settingsId && v.descriptor.hasSettings) {
    try {
      settings(p, m, saved)
    } catch {
      if (!(await confirm(m.name, "저장한 설정을 읽을 수 없습니다. 기본값으로 계속할까요?", "기본값 사용")))
        return false
      resetSettings = true
    }
  }
  await install(
    p,
    m,
    state,
    v,
    m.kind === "manager" ? (work) => work() : admin.change,
    repair,
    reuse,
    resetSettings,
  )
  await show(
    label + " 완료",
    m.name + " · " + m.version + (m.kind === "manager" ? "\n다음에 열면 새 Manager가 실행됩니다." : ""),
  )
  return true
}
export async function rollback(admin: Admin, id: string, state: State) {
  const t = moduleTarget(id)
  ensure(state.previous)
  const v = installed(admin.platform, t, state.previous)
  if (await confirm("이전 버전 복원", approval(admin.platform, v) + "\n당시 설정도 복원합니다.", "복원"))
    admin.change(() => restore(admin.platform, t, state))
}
export async function reinstall(admin: Admin, id: string, state: State, candidate?: Verified) {
  ensure(state.current)
  let v
  try {
    v = repairCandidate(admin.platform, moduleTarget(id), state.current)
  } catch {
    ensure(candidate?.hash === state.current.descriptorHash && candidate)
    v = candidate
  }
  return approve(admin, state, v, true)
}
export async function removeModule(admin: Admin, id: string, state: State) {
  const values = []
  for (const label of ["설정", "데이터", "비밀값"]) {
    const choice = await choose(label + " 처리", id, [label + " 유지", label + " 삭제"])
    if (choice < 0) return
    values.push(choice === 1)
  }
  if (!(await confirm("모듈 삭제", id + "\nApple 단축어와 자동화는 단축어 앱에서 정리하세요.", "삭제", true)))
    return
  const [removeSettings, removeData, removeSecrets] = values
  admin.change(() =>
    transaction(admin.platform, moduleTarget(id), (tx) => {
      expectState(tx.state, state)
      tx.remove({ removeSettings, removeData, removeSecrets })
    }),
  )
}
