import { test } from "node:test"
import assert from "node:assert/strict"
import { cp, mkdtemp, readFile, rm, symlink } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import { writeDev } from "../../../scripts/build.ts"
import { temporaryKey } from "../../../scripts/pipeline.ts"
import type { AutomationContext, Dictionary, ResultImage } from "../../core/contracts.ts"
import { validateInput, validateManifest } from "../../core/validation.ts"
import manifest from "./manifest.json" with { type: "json" }
import { run } from "./index.ts"

const info: unknown = manifest
validateManifest(info)
const context: AutomationContext = { settings: {}, apiKey: { get: () => undefined, set() {}, remove() {} } }

test("기본 수량은 d6 두 개이며 각 주사위마다 한 번만 뽑는다", (t) => {
  assert.equal(manifest.name, "Cutz 주사위 굴리기")
  assert.equal(manifest.description, "다이스 롤")
  assert.equal(manifest.quantityPicker.initial, "d6")
  assert.deepEqual(manifest.inputFields, [
    { key: "count", label: "주사위 개수", type: "number", min: 1, max: 20, default: 2 },
  ])
  const samples = [0, 1 - Number.EPSILON, 2 / 6, 4 / 6]
  const draw = t.mock.method(Math, "random", () => samples.shift()!)
  validateInput(info, { count: 2 }, "dictionary")
  assert.deepEqual(run({ count: 2 }, context), { sides: [6, 6], rolls: [1, 6], total: 7, text: "1 + 6 = 7" })
  assert.deepEqual(run({ d6: 2 }), { sides: [6, 6], rolls: [3, 5], total: 8, text: "3 + 5 = 8" })
  assert.equal(draw.mock.callCount(), 4)
})

test("혼합 주사위는 면수 순으로 한 번만 표시하고 화면과 같은 값을 반환한다", (t) => {
  const samples = [2 / 6, 4 / 6, 1 - Number.EPSILON]
  const draw = t.mock.method(Math, "random", () => samples.shift()!)
  const input = { d20: 1, d6: 2 }
  validateInput(info, input, "dictionary")
  const images: ResultImage[] = []
  const result = run(input, { ...context, setImage: image => images.push(image) })
  assert.deepEqual(result, { sides: [6, 6, 20], rolls: [3, 5, 20], total: 28, text: "3 + 5 + 20 = 28" })
  assert.equal(draw.mock.callCount(), 3)
  assert.equal(images.length, 1)
  assert.ok("svg" in images[0] && images[0].animation)
  assert.equal(images[0].repeat?.label, "다시 굴리기")
  assert.deepEqual([...images[0].svg.matchAll(/<title>(.*?)<\/title>/g)].map(m => m[1]), ["d6 · 3", "d6 · 5", "d20 · 20"])
  assert.match(images[0].svg, />28<\/text>/)
})

test("d2부터 d20까지 최솟값과 최댓값, 20개 합계의 상한을 확인한다", (t) => {
  let sample = 0
  const draw = t.mock.method(Math, "random", () => sample)
  for (let sides = 2; sides <= 20; sides++) {
    const input = { ["d" + sides]: 1 }
    sample = 0
    assert.equal(run(input).total, 1)
    sample = 1 - Number.EPSILON
    assert.deepEqual(run(input), { sides: [sides], rolls: [sides], total: sides, text: String(sides) })
  }
  assert.equal(run({ count: 20 }).total, 120)
  assert.equal(run({ d20: 20 }).total, 400)
  assert.equal(draw.mock.callCount(), 78)
})

test("종류, 개수, 합계가 잘못됐거나 입력이 비어 있으면 한 번도 굴리지 않는다", (t) => {
  const draw = t.mock.method(Math, "random", () => 0)
  const invalid: Dictionary[] = [
    {}, { count: 0 }, { count: -1 }, { count: 1.5 }, { count: 21 }, { count: "2" }, { count: NaN },
    { d1: 1 }, { d21: 1 }, { d6: 1.5 }, { d4: -1, d8: 2 }, { d20: 0 }, { d6: 1, d20: 20 },
    { d6: 1, count: 1 }, { d6: 2, extra: 1 }, { d6: Infinity }, { d20: null },
  ]
  for (const input of invalid) {
    assert.throws(() => validateInput(info, input, "dictionary"), { code: "INVALID_INPUT" })
    assert.throws(() => run(input))
  }
  assert.throws(() => validateInput(info, {}, "id"), { code: "INVALID_INPUT" })
  assert.equal(draw.mock.callCount(), 0)
})

test("선택기 종류, 기본값, 숫자 필드가 일치해야 한다", () => {
  const picker = manifest.quantityPicker
  for (const invalid of [
    { options: [] }, { options: ["d6", "d6"] }, { options: ["d6", "count"] }, { initial: "unknown" },
    { action: " " }, { options: ["d6", "<tag>"] },
  ]) {
    assert.throws(() => validateManifest({ ...manifest, quantityPicker: { ...picker, ...invalid } }))
  }
  const [field] = manifest.inputFields
  for (const inputFields of [[field, { ...field, key: "size" }], [{ ...field, default: 1.5 }], [{ ...field, min: 0 }]])
    assert.throws(() => validateManifest({ ...manifest, inputFields }))
})

test("설치한 단축어와 Manager에서 다시 굴리기, 취소, 기본 메뉴 전환, 자동화 반환", async (t) => {
  const base = await mkdtemp(join(tmpdir(), "cutz-dice-"))
  t.after(() => rm(base, { recursive: true, force: true }))
  const root = join(base, "modules")
  await symlink(join(import.meta.dirname, "../../core"), join(base, "core"), "dir")
  await cp(import.meta.dirname, join(root, manifest.id), { recursive: true })
  await writeDev(base, temporaryKey(), root)
  const bundle = await readFile(join(base, "standalone.js"), "utf8")
  const mock = await readFile("tests/fixtures/scriptable.js", "utf8")
  const scenario = await readFile("tests/fixtures/roll-dice.js", "utf8")
  const result = await runInNewContext(`${mock}
    async function runInline(){${bundle}}
    ${scenario}
    diceScenario(${JSON.stringify(manifest.devICloudURL)})`, { decodeBase64: (text: string) => Buffer.from(text, "base64") })
  assert.equal(result, "OK")
})
