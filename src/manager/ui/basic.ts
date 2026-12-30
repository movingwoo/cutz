import { listName, type Action } from "./actions.ts"
import { choose, show } from "../../sdk/ui/dialogs.ts"
import { current, hint, warning, type Library } from "./library.ts"

export async function basic(root: Action): Promise<Action | undefined> {
  const stack = [root]
  while (stack.length) {
    const current = stack[stack.length - 1]
    const title = current.title ?? current.label
    const options = current.children!
    if (!options.length) {
      await show(title, "표시할 항목이 없습니다.")
      stack.pop()
      continue
    }
    const index = await choose(
      title,
      current.detail ?? "",
      options.map((c) => c.label),
    )
    const selected = options[index]
    const item = selected?.open ? selected.open() : selected
    if (!item) stack.pop()
    else if (item.children) stack.push(item)
    else return item
  }
  return undefined
}

function updateActions(library: Library): Action[] {
  const updates = library.updates
  const menu: Action[] = updates.map(item => ({
    label: listName(item.name) + " 업데이트",
    run: () => library.apply([item]),
  }))
  if (updates.length > 1) menu.unshift({ label: "모두 업데이트", run: () => library.apply(updates) })
  return menu
}

// 표를 표시할 수 없는 환경에서도 같은 승인과 복구 작업을 사용한다.
export function fallback(library: Library): Action {
  const label = library.section
  if (label === "단축어") {
    const shortcuts = [...library.items.values()].flatMap(item => item.shortcut ? [{
      label: item.shortcut.label,
      open: () => library.reload(item.id).shortcut,
    }] : [])
    return {
      label,
      detail: shortcuts.length ? undefined : "목록이 비어 있습니다.",
      children: [{
        label: "목록 새로고침",
        async run() {
          await library.refresh()
          if (library.error) await show("작업을 완료하지 못했습니다", library.error)
        },
      }, ...shortcuts],
    }
  }
  const check: Action = {
    label: "업데이트 확인",
    async run() {
      await library.refresh()
      if (library.error) {
        await show("업데이트 확인 실패", library.error)
        return
      }
      const items = updateActions(library)
      const message = library.incomplete ? warning : ""
      if (!items.length) {
        await show(label, message || current)
        return
      }
      const selected = await basic({ label, detail: message, children: items })
      return selected?.run?.()
    },
  }
  return { label, detail: hint, children: [check, ...updateActions(library)] }
}
