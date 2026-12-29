import type { AutomationContext, Dictionary } from "../../core/contracts.ts"
import { quantityCounts } from "../../core/validation.ts"
import manifest from "./manifest.json" with { type: "json" }
import { resultImage } from "./result.ts"

export function run(input: Dictionary, context?: AutomationContext) {
  const counts = quantityCounts(manifest.inputFields[0], manifest.quantityPicker, input)
  if (!counts) throw Error("주사위를 합쳐서 1~20개 선택하세요.")

  // 단축어가 사전 키의 순서를 바꾸더라도 화면과 반환값은 면수 순으로 정렬한다.
  const sides = Object.entries(counts)
    .flatMap(([key, count]) => Array<number>(count).fill(Number(key.slice(1))))
    .sort((a, b) => a - b)
  const rolls = sides.map((faces) => Math.floor(Math.random() * faces) + 1)
  const total = rolls.reduce((sum, roll) => sum + roll, 0)
  const text = rolls.length === 1 ? String(total) : rolls.join(" + ") + " = " + total
  context?.setImage?.(resultImage(sides, rolls, total))
  return { sides, rolls, total, text }
}
