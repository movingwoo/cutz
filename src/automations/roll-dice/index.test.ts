import { test } from "node:test"
import assert from "node:assert/strict"
import type { Dictionary } from "../../contracts/request.ts"
import spec from "./index.ts"
import { prompt } from "./ui.ts"
import { resultImage } from "./result.ts"

test("종류, 개수, 합계가 잘못됐거나 입력이 비어 있으면 한 번도 굴리지 않는다", () => {
  const invalid: Dictionary[] = [
    {},
    { count: 0 },
    { count: -1 },
    { count: 1.5 },
    { count: 21 },
    { count: "2" },
    { count: NaN },
    { d1: 1 },
    { d21: 1 },
    { d6: 1.5 },
    { d4: -1, d8: 2 },
    { d20: 0 },
    { d6: 1, d20: 20 },
    { d6: 1, count: 1 },
    { d6: 2, extra: 1 },
    { d6: Infinity },
    { d20: null },
  ]
  for (const value of invalid) assert.ok(!spec.validate(value).ok)
})
function run(raw: Dictionary, random: () => number) {
  const input = spec.validate(raw)
  assert.ok(input.ok)
  return spec.run(input.value, { id: "roll-dice", settings: {}, random })
}
test("기본값, 혼합 주사위와 SVG의 눈·합계가 일치한다", async () => {
  assert.equal(prompt.field.default, 2)
  assert.equal(prompt.picker.initial, "d6")
  const samples = [2 / 6, 4 / 6, 1 - Number.EPSILON]
  const data = await run({ d20: 1, d6: 2 }, () => samples.shift()!)
  assert.deepEqual(data, { sides: [6, 6, 20], rolls: [3, 5, 20], total: 28, text: "3 + 5 + 20 = 28" })
  const image = resultImage(data.sides, data.rolls, data.total)
  assert.equal(samples.length, 0)
  assert.ok("svg" in image && image.animation)
  assert.equal(image.repeat?.label, "다시 굴리기")
  assert.deepEqual(
    [...image.svg.matchAll(/<title>(.*?)<\/title>/g)].map((m) => m[1]),
    ["d6 · 3", "d6 · 5", "d20 · 20"],
  )
  assert.match(image.svg, />28<\/text>/)
})
test("d2부터 d20까지 최솟값과 최댓값, 20개 합계의 상한을 확인한다", async () => {
  let calls = 0
  const max = () => {
    calls++
    return 1 - Number.EPSILON
  }
  for (let sides = 2; sides <= 20; sides++) {
    const input = { ["d" + sides]: 1 }
    assert.equal((await run(input, () => 0)).total, 1)
    assert.equal((await run(input, max)).total, sides)
  }
  assert.equal((await run({ count: 20 }, max)).total, 120)
  assert.equal((await run({ d20: 20 }, max)).total, 400)
  assert.equal(calls, 59)
})
