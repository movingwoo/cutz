import { integerInRange } from "../../sdk/numbers.ts"
import type { Validation } from "../../contracts/module.ts"
import type { Dictionary } from "../../contracts/request.ts"
import { defineModule } from "../../sdk/define-module.ts"
import { exact, record } from "../../sdk/validation.ts"
import { blockSizes } from "./pixels.ts"
import { interactive } from "./ui.ts"

type Point = { x: number; y: number }
type Region = (Point & { width: number; height: number }) | { points: Point[]; radius: number }
export type Plan = { regions: Region[]; blockSize: number }
type Input = Plan & { width: number; height: number }

const integer = (value: unknown): value is number => Number.isSafeInteger(value)
const invalid = { ok: false } as const

function validate(raw: Readonly<Dictionary>): Validation<Input> {
  const { width, height, regions, blockSize } = raw
  if (!exact(raw, ["width", "height", "regions", "blockSize"]) ||
      !integer(width) || width <= 0 || !integer(height) || height <= 0 ||
      !Array.isArray(regions) || !integerInRange(blockSize, blockSizes.min, blockSizes.max)) return invalid

  const clipped: Region[] = []
  for (const r of regions) {
    if (!record(r)) return invalid
    if (exact(r, ["points", "radius"])) {
      if (!integer(r.radius) || r.radius <= 0 || !Array.isArray(r.points) || !r.points.length) return invalid
      const points: Point[] = []
      for (const p of r.points) {
        if (!record(p) || !exact(p, ["x", "y"]) ||
            !integerInRange(p.x, 0, width - 1) || !integerInRange(p.y, 0, height - 1)) return invalid
        points.push({ x: p.x, y: p.y })
      }
      clipped.push({ points, radius: r.radius })
      continue
    }
    if (!exact(r, ["x", "y", "width", "height"])) return invalid
    if (!integer(r.x) || !integer(r.y) || !integer(r.width) || r.width < 0 || !integer(r.height) || r.height < 0)
      return invalid
    const x = Math.max(0, r.x), y = Math.max(0, r.y)
    const right = Math.min(width, r.x + r.width), bottom = Math.min(height, r.y + r.height)
    if (right > x && bottom > y) clipped.push({ x, y, width: right - x, height: bottom - y })
  }
  return clipped.length ? { ok: true, value: { width, height, regions: clipped, blockSize } } : invalid
}

export default defineModule<Input, Plan>({
  validate,
  run({ regions, blockSize }, _context) {
    return { regions, blockSize }
  },
  interactive,
})
