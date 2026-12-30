import type { Admin } from "../contracts/manager.ts"
import type { State, Verified } from "../contracts/package.ts"
import { sameExecution, sameShortcut } from "../packages/verify.ts"
import type { Receipt } from "./shortcuts.ts"
import { deliver } from "./shortcuts.ts"
import { approve } from "./installer.ts"

export function changes(active: Verified | undefined, receipt: Receipt, v?: Verified) {
  const module = !!(active && v && !sameExecution(active.descriptor, v.descriptor))
  const shortcut = !!(
    v?.descriptor.shortcut &&
    receipt.current &&
    !receipt.pending &&
    !sameShortcut(receipt.current, v.descriptor.shortcut)
  )
  return { module, shortcut }
}
export async function update(admin: Admin, state: State, v: Verified, change: ReturnType<typeof changes>) {
  if (change.module && !(await approve(admin, state, v))) return false
  if (change.shortcut) return deliver(admin, v)
  return true
}
