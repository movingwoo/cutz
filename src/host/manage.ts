import { MANAGER, type Platform } from "../contracts/package.ts"
import type { Admin } from "../contracts/manager.ts"
import { expectState, transaction } from "../packages/state.ts"
import { load } from "../packages/verify.ts"
import { ensure } from "../packages/errors.ts"
import { isId } from "../packages/format.ts"
import { clearHistory, history } from "./logs.ts"
import { recover } from "./recovery.ts"
import { editSettings, openInteractive } from "./execute.ts"

function loadManager(p: Platform) {
  return transaction(p, MANAGER, ({ state }) => {
    ensure(state.current, "NOT_INSTALLED")
    const { main } = load(p, MANAGER, state.current)
    ensure(main)
    return { main, state }
  })
}
export async function openManager(p: Platform) {
  let loaded
  try {
    loaded = loadManager(p)
  } catch {
    if (!(await recover(p))) return
    loaded = loadManager(p)
  }
  const { main, state } = loaded
  const admin: Admin = {
    platform: p,
    session: state,
    change(work) {
      // 관리 요청은 Manager부터 잠근다. 대상 잠금 안에서 역순으로 획득하지 않는다.
      return transaction(p, MANAGER, (tx) => {
        expectState(tx.state, state)
        return work()
      })
    },
    recover: () => recover(p, state),
    history: () => history(p),
    clearHistory: () => admin.change(() => clearHistory(p)),
  }
  const exit = await main(admin)
  if (exit.kind === "done") return
  admin.change(() => ensure(isId(exit.id), "INVALID_INPUT"))
  if (exit.kind === "interactive") return openInteractive(p, exit.id)
  ensure(exit.kind === "settings", "INVALID_INPUT")
  return editSettings(p, exit.id, admin.change)
}
