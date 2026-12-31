import { defineModule } from "../../sdk/define-module.ts"
import { randomIndex } from "../../sdk/numbers.ts"
import { validate, type LadderData, type LadderInput } from "./rules.ts"
import { interactive } from "./ui.ts"

export default defineModule<LadderInput, LadderData>({
  validate,
  run({ names, results }, context) {
    // 같은 결과 문구도 서로 다른 칸이다. 칸 번호만 한 번 섞고 공개 순서와 분리한다.
    const slots = names.map((_, i) => i + 1)
    for (let i = slots.length - 1; i > 0; i--) {
      const j = randomIndex(context, i + 1)
      const slot = slots[i]
      slots[i] = slots[j]
      slots[j] = slot
    }
    return { assignments: names.map((name, i) => ({ name, slot: slots[i], result: results[slots[i] - 1] })) }
  },
  interactive,
})
