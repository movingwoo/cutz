import { integerInRange } from "../../sdk/numbers.ts"
import { defineModule } from "../../sdk/define-module.ts"
import { exact } from "../../sdk/validation.ts"
import { maxPhotos, order, type Input, type Plan } from "./playback.ts"
import { interactive } from "./ui.ts"

export default defineModule<Input, Plan>({
  validate(raw) {
    const { count, mode, seconds } = raw
    if (!exact(raw, ["count", "mode", "seconds"]) ||
        !integerInRange(count, 2, maxPhotos) ||
        (mode !== "forward" && mode !== "reverse" && mode !== "pingpong") ||
        typeof seconds !== "number" || !Number.isInteger(seconds * 10) || seconds < 0.1 || seconds > 2)
      return { ok: false }
    return { ok: true, value: { count, mode, seconds } }
  },
  run({ count, mode, seconds }, _context) {
    return { order: order(count, mode), seconds }
  },
  interactive,
})
