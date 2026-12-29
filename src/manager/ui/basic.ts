import type { Action } from "./actions.ts"
import { choose, show } from "../../sdk/ui/dialogs.ts"

export async function basic(actions: Action[]): Promise<Action | undefined> {
  const stack: Action[] = [{ label: "Cutz Manager", children: actions }]
  while (stack.length) {
    const current = stack[stack.length - 1]
    const options = current.children!
    if (!options.length) {
      await show(current.label, "표시할 항목이 없습니다.")
      stack.pop()
      continue
    }
    const index = await choose(
      current.label,
      current.detail ?? "",
      options.map((c) => c.label),
    )
    const item = options[index]
    if (!item) stack.pop()
    else if (item.children) stack.push(item)
    else return item
  }
  return undefined
}
