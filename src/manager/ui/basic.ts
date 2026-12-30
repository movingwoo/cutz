import { listName, type Action } from "./actions.ts"
import { choose, show } from "../../sdk/ui/dialogs.ts"
import { current, hint, page, warning, type Library } from "./library.ts"

export async function basic(root: Action): Promise<Action | undefined> {
  const stack = [root]
  let offset = 0
  while (stack.length) {
    const current = stack[stack.length - 1]
    const title = current.title ?? current.label
    const all = current.children!
    const pinned = current.pinned
    const part = pinned === undefined ? undefined : page(all.slice(pinned), offset)
    const options = part ? [...all.slice(0, pinned), ...part.rows] : all
    if (!options.length) {
      await show(title, "표시할 항목이 없습니다.")
      stack.pop()
      continue
    }
    const labels = options.map(c => c.label)
    const pages = new Map<number, number>()
    if (part?.previous !== undefined) pages.set(labels.push("이전") - 1, part.previous)
    if (part?.next !== undefined) pages.set(labels.push("더 보기") - 1, part.next)
    const index = await choose(title, [current.detail, part?.range].filter(Boolean).join("\n"), labels)
    const destination = pages.get(index)
    if (destination !== undefined) {
      offset = destination
      continue
    }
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
    const shortcuts = [...library.items.values()].flatMap(({ id, shortcut }) => shortcut ? [{
      get label() { return library.items.get(id)?.shortcut?.label ?? shortcut.label },
      open: () => library.reload(id).shortcut,
    }] : [])
    return {
      label,
      pinned: 1,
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
      const selected = await basic({ label, detail: message, children: items, pinned: items.length > 1 ? 1 : 0 })
      return selected?.run?.()
    },
  }
  const items = updateActions(library)
  return { label, detail: hint, children: [check, ...items], pinned: items.length > 1 ? 2 : 1 }
}
