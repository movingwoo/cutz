import { randomIndex } from "../../sdk/numbers.ts"
import { defineModule } from "../../sdk/define-module.ts"
import { label, validate, type LotsData, type LotsInput, type Ticket } from "./rules.ts"
import { interactive } from "./ui.ts"

export default defineModule<LotsInput, LotsData>({
  validate,
  run({ count, winners }, context) {
    const bag: Ticket["result"][] = Array.from({ length: count }, (_, i) => (i < winners ? "당첨" : "꽝"))
    for (let i = count - 1; i > 0; i--) {
      const j = randomIndex(context, i + 1)
      const temp = bag[i]
      bag[i] = bag[j]
      bag[j] = temp
    }
    const tickets = bag.map((result, i) => ({ number: i + 1, result }))
    return { tickets, text: tickets.map(label).join(", ") }
  },
  interactive,
})
