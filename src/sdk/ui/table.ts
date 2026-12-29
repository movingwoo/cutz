import type { Dictionary } from "../../contracts/request.ts"

export type QuantityPrompt = {
  title: string
  field: { label: string; default: number; min: number; max: number }
  picker: { initial: string; options: string[]; action: string }
}

// 첫 화면은 Scriptable에서 직접 구성한다. 사용자가 실행 버튼을 누른 경우에만 입력을 반환한다.
export const tableAvailable = () => typeof UITable !== "undefined" && typeof UITableRow !== "undefined"
export async function quantityTable({ title, field, picker }: QuantityPrompt) {
  const table = new UITable()
  table.showSeparators = true
  const counts = new Map([[picker.initial, field.default!]])
  let expanded = false
  let input: Dictionary | undefined

  function row(height = 48) {
    const item = new UITableRow()
    item.height = height
    return item
  }
  function button(item: UITableRow, label: string, tap: () => void, submit = false) {
    const cell = item.addButton(label)
    cell.widthWeight = 1
    cell.centerAligned()
    cell.dismissOnTap = submit
    cell.onTap = () => {
      if (input) return
      tap()
      if (!submit) {
        draw()
        table.reload()
      }
    }
  }
  function totalCount() {
    return [...counts.values()].reduce((a, b) => a + b, 0)
  }
  function adjust(key: string, delta: number) {
    const next = (counts.get(key) ?? 0) + delta
    if (next < 0 || totalCount() + delta > field.max) return
    if (next) counts.set(key, next)
    else counts.delete(key)
  }
  function draw() {
    table.removeAllRows()
    const total = totalCount()
    const header = row(62)
    header.addText(title, `${field.label}  ${total} / ${field.max}`).widthWeight = 3
    button(header, "비우기", () => counts.clear())
    table.addRow(header)

    const controls = row(56)
    const summary = Array.from(counts, ([key, n]) => key + " × " + n).join(" + ")
    controls.addText(summary || "종류별로 개수를 선택하세요.").widthWeight = 3
    if (total >= field.min && total <= field.max)
      button(
        controls,
        picker.action,
        () => {
          input = Object.fromEntries(counts)
        },
        true,
      )
    table.addRow(controls)

    for (const key of picker.options.slice(0, expanded ? picker.options.length : 6)) {
      const item = row()
      const count = counts.get(key) ?? 0
      item.addText(key).widthWeight = 2
      if (count) button(item, "−", () => adjust(key, -1))
      else item.addText("").widthWeight = 1
      const value = item.addText(String(count))
      value.widthWeight = 1
      value.centerAligned()
      if (total < field.max) button(item, "+", () => adjust(key, 1))
      else item.addText("").widthWeight = 1
      table.addRow(item)
    }
    if (!expanded && picker.options.length > 6) {
      const more = row()
      button(more, "다른 종류", () => {
        expanded = true
      })
      table.addRow(more)
    }
  }
  draw()
  await table.present(false)
  return input
}
