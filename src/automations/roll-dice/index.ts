import { executionAction } from "../../sdk/action.ts"
import { integerInRange, randomIndex } from "../../sdk/numbers.ts"
import { defineModule } from "../../sdk/define-module.ts"
import { imageDialog } from "../../sdk/ui/animation.ts"
import { resultImage } from "./result.ts"
import { prompt, selectDice } from "./ui.ts"

type Dice = { sides: number[] }
type Outcome = Dice & { rolls: number[]; total: number; text: string }

export default defineModule<Dice, Outcome>({
  validate(raw) {
    const sides: number[] = []
    const entries = Object.entries(raw)
    for (const [key, value] of entries) {
      const option = entries.length === 1 && key === "count" ? prompt.picker.initial : key
      if (
        !prompt.picker.options.includes(option) ||
        !integerInRange(value, 1, prompt.field.max - sides.length)
      )
        return { ok: false }
      for (let i = 0; i < value; i++) sides.push(Number(option.slice(1)))
    }
    // 단축어가 사전 키의 순서를 바꾸더라도 화면과 반환값은 면수 순으로 정렬한다.
    if (!sides.length) return { ok: false }
    return { ok: true, value: { sides: sides.sort((a, b) => a - b) } }
  },
  run({ sides }, context) {
    const rolls = sides.map((faces) => randomIndex(context, faces) + 1)
    const total = rolls.reduce((a, b) => a + b, 0)
    const text = rolls.length === 1 ? String(total) : rolls.join(" + ") + " = " + total
    return { sides, rolls, total, text }
  },
  async interactive(ctx) {
    const raw = await selectDice()
    if (!raw) return { kind: "cancelled" }
    const display = imageDialog()
    // 화면에서는 반복 요청만 받는다. 처음에 승인한 입력과 설치 상태를 매번 다시 검증한다.
    for (let sequence = 1; ; sequence++) {
      const r = await ctx.execute(raw, executionAction(sequence))
      if (!r.ok) return { kind: "failed", error: r.error }
      const { sides, rolls, total, text } = r.data
      if (!(await display(prompt.title, text, resultImage(sides, rolls, total)))) return { kind: "done" }
    }
  },
})
