import type { Admin } from "../contracts/manager.ts"
import { moduleTarget, type State } from "../contracts/package.ts"
import { fingerprint, releaseStaleLock, resetBroken, expectState, transaction } from "../packages/state.ts"
import { ensure } from "../packages/errors.ts"
import { putJson, readJson } from "../packages/io.ts"
import { pathFor, validKey } from "../packages/format.ts"
import { choose, confirm, show } from "../sdk/ui/dialogs.ts"

export async function recoverModule(admin: Admin, id: string) {
  const p = admin.platform,
    t = moduleTarget(id),
    root = pathFor(t)
  const lock = p.storage.read(root + "state.lock")
  if (lock) {
    if (await confirm("잠금 해제", id + "\n다른 실행을 모두 종료한 다음 해제하세요.", "해제", true))
      admin.change(() => releaseStaleLock(p, root, lock))
    return
  }
  const stamp = fingerprint(p, t)
  if (await confirm("설치 상태 복구", id + "\n손상된 상태를 보관합니다. 이후 다시 설치하세요.", "복구", true))
    admin.change(() => resetBroken(p, t, stamp))
}

export async function manageSecret(admin: Admin, id: string, state: State, name: string) {
  ensure(validKey(name))
  const p = admin.platform,
    t = moduleTarget(id)
  const choice = await choose("비밀값 관리", id + " · " + name, ["등록", "삭제"])
  if (choice < 0) return
  let value: string | undefined
  if (choice === 0) {
    const alert = new Alert()
    alert.title = name
    alert.addSecureTextField("비밀값", "")
    alert.addAction("저장")
    alert.addCancelAction("취소")
    if ((await alert.presentAlert()) !== 0) return
    value = alert.textFieldValue(0)
    if (!value) return
  } else if (!(await confirm(name, "비밀값을 삭제할까요?", "삭제", true))) return
  admin.change(() =>
    transaction(p, t, (tx) => {
      expectState(tx.state, state)
      const path = pathFor(t) + "secrets.json"
      const names = readJson(p, path) ?? []
      ensure(Array.isArray(names) && names.every(validKey))
      const key = p.key(id, name)
      if (value) {
        putJson(p, path, [...new Set([...names, name])])
        key.set(value)
      } else key.remove()
    }),
  )
}
export async function logs(admin: Admin) {
  const rows = admin.history()
  if (!rows.length) {
    await show("실행 기록", "기록이 없습니다.")
    return
  }
  for (let i = 0; i < rows.length; i += 10) {
    const message = rows
      .slice(i, i + 10)
      .map(
        (r) =>
          new Date(r.time).toLocaleString() +
          "\n" +
          r.id +
          " · " +
          (r.version ?? "-") +
          " · " +
          (r.ok ? "성공" : r.code),
      )
      .join("\n\n")
    const actions = ["확인", "기록 지우기"]
    if (rows.length > i + 10) actions.push("이전 기록")
    const choice = await choose("실행 기록", message, actions)
    if (choice === 2) continue
    if (choice === 1 && (await confirm("기록 지우기", "이 기기의 실행 기록을 모두 지울까요?", "삭제", true)))
      admin.clearHistory()
    return
  }
}
