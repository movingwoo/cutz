import { tableAvailable, quantityTable, type QuantityPrompt } from "../../sdk/ui/table.ts"
import { choose, ask, show } from "../../sdk/ui/dialogs.ts"

export const prompt: QuantityPrompt = {
  title: "Cutz 주사위 굴리기",
  field: { label: "주사위 개수", min: 1, max: 20, default: 2 },
  picker: {
    initial: "d6",
    action: "굴리기",
    options: [
      "d4",
      "d6",
      "d8",
      "d10",
      "d12",
      "d20",
      "d2",
      "d3",
      "d5",
      "d7",
      "d9",
      "d11",
      "d13",
      "d14",
      "d15",
      "d16",
      "d17",
      "d18",
      "d19",
    ],
  },
}

// 기본 메뉴와 이전 시작 코드에서도 모든 종류를 고를 수 있다.
export async function selectDice() {
  if (tableAvailable()) {
    try {
      return await quantityTable(prompt)
    } catch {
      /* 표를 열지 못한 기기에서도 종류와 개수를 기본 메뉴로 선택할 수 있다. */
    }
  }
  const { title, field, picker } = prompt
  const counts = new Map([[picker.initial, field.default]])
  while (true) {
    const total = Array.from(counts.values()).reduce((a, b) => a + b, 0)
    const actions = picker.options.map((key) => key + " · " + (counts.get(key) ?? 0) + "개")
    const ready = total >= field.min
    if (ready) actions.unshift(picker.action)
    const choice = await choose(title, field.label + "  " + total + " / " + field.max, actions)
    if (choice < 0) return
    if (ready && !choice) return Object.fromEntries(counts)
    const key = picker.options[choice - Number(ready)]
    const old = counts.get(key) ?? 0
    const max = field.max - total + old
    const answer = await ask(key, [{ label: "개수", value: String(old) }], "확인", "0 ~ " + max)
    if (!answer) return
    const count = Number(answer[0])
    if (!/^\d+$/.test(answer[0]) || count > max) {
      await show(title, "0부터 " + max + "까지 정수로 입력하세요.")
      continue
    }
    if (count) counts.set(key, count)
    else counts.delete(key)
  }
}
