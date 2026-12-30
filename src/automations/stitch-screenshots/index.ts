import { defineModule } from "../../sdk/define-module.ts"
import { plan, validate, type Input, type Plan } from "./overlap.ts"
import { interactive } from "./ui.ts"

export default defineModule<Input, Plan>({
  validate,
  run(input, _context) {
    return plan(input.rows)
  },
  interactive,
})
