import type { Dialogs, Dictionary, ModuleInfo, Platform, NumberField, QuantityPrompt } from "../../core/contracts.ts"
import { runInteractive } from "../../core/runtime.ts"
import { inRange } from "../../core/validation.ts"

export async function form(
  p: Pick<Platform, "ui">,
  title: string,
  fields: NumberField[] = [],
  initial: Dictionary = {}
) {
  const values: Dictionary = {}
  for (const field of fields) {
    const value = initial[field.key]
    const number = await p.ui.number(title, field, inRange(value, field) ? value : field.default)
    if (number === undefined) return undefined
    values[field.key] = number
  }
  return values
}

// 기본 메뉴와 이전 시작 코드에서도 모든 종류를 고를 수 있다.
export async function nativeQuantities(ui: Dialogs, { title, field, picker }: QuantityPrompt) {
  const counts = new Map([[picker.initial, field.default!]])
  while (true) {
    const total = Array.from(counts.values()).reduce((a, b) => a + b, 0)
    const actions = picker.options.map(key => key + " · " + (counts.get(key) ?? 0) + "개")
    const ready = total >= field.min
    if (ready) actions.unshift(picker.action)
    const choice = await ui.choose(title, `${field.label}  ${total} / ${field.max}`, actions)
    if (choice < 0) return
    if (ready && choice === 0) {
      return {
        input: Object.fromEntries(counts),
        show: (title: string, message: string) => ui.show(title, message),
      }
    }
    const key = picker.options[choice - Number(ready)]
    const old = counts.get(key) ?? 0
    const max = field.max - total + old
    if (!max) {
      await ui.show(title, "다른 종류의 개수를 먼저 줄이세요.")
      continue
    }
    const value = await ui.number(title, { ...field, label: key, min: 0, max }, old)
    if (value === undefined) return
    if (!Number.isInteger(value)) {
      await ui.show(title, "개수는 정수로 입력하세요.")
      continue
    }
    if (value) counts.set(key, value)
    else counts.delete(key)
  }
}

export async function runQuantities(p: Platform, item: ModuleInfo, generation: number) {
  const prompt = { title: item.name, field: item.inputFields![0], picker: item.quantityPicker! }
  const choice = p.ui.quantities ? await p.ui.quantities(prompt) : await nativeQuantities(p.ui, prompt)
  if (!choice) return
  const result = await runInteractive(p, item.id, choice.input, generation)
  if (!result.ok) return choice.show(item.name, result.error.message)
  await choice.show(item.name, result.message, result.image)
}
