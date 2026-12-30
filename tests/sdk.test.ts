import { test } from "node:test"
import assert from "node:assert/strict"
import { executionAction } from "../src/sdk/action.ts"
import { withDefault } from "../src/sdk/default.ts"
import { integerInRange, randomIndex } from "../src/sdk/numbers.ts"
import { ask } from "../src/sdk/ui/dialogs.ts"
import { isCancelled } from "../src/sdk/ui/cancellation.ts"
import { tableAvailable } from "../src/sdk/ui/table-available.ts"

test("정수 범위의 양 끝과 난수 한 번으로 선택할 수 있는 첫 항목과 마지막 항목", () => {
  for (const n of [1, 2, 3]) assert.ok(integerInRange(n, 1, 3))
  for (const n of [null, "1", 0, 1.5, 4, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])
    assert.ok(!integerInRange(n, 1, 3))
  const values = [0, 0.5, 1 - Number.EPSILON]
  const context = { random: () => values.shift()! }
  assert.throws(() => randomIndex(context, 0))
  assert.deepEqual([4, 4, 4].map(n => randomIndex(context, n)), [0, 2, 3])
  assert.equal(values.length, 0)
})

test("첫 제출과 사용자가 직접 요청한 재실행의 순번", () => {
  assert.deepEqual(executionAction(1), { kind: "submit", sequence: 1 })
  assert.deepEqual(executionAction(2), { kind: "retry", sequence: 2 })
  for (const n of [-1, 0, 2.1, NaN]) assert.throws(() => executionAction(n))
})

test("파일 선택 취소와 접근 실패를 구분한다", () => {
  for (const e of [new Error("Cancelled"), "선택 취소", Object.assign(new Error(), { name: "AbortError" })])
    assert.ok(isCancelled(e))
  for (const e of [null, new Error("Permission denied"), "잘못된 사진"]) assert.ok(!isCancelled(e))
})

test("응답은 입력칸 순서로 돌려주고 입력과 실행을 취소하면 값을 읽거나 실행하지 않는다", async t => {
  t.after(() => Reflect.deleteProperty(globalThis, "Alert"))
  const decisions = [-1, 0, -1, 0, 0]
  const fields: number[] = []
  const alerts: string[] = []
  Object.assign(globalThis, { Alert: class {
    message!: string
    values: string[] = []
    addTextField(_label: string, value: string) { this.values.push(value) }
    textFieldValue(index: number) { fields.push(index); return this.values[index] }
    addAction() {}
    addCancelAction() {}
    async presentAlert() { alerts.push(this.message); return decisions.shift() }
  } })
  const field = { label: "이름", value: "하나" }
  assert.equal(await ask("검색", [field], "검색"), null)
  assert.deepEqual(fields, [])
  const pair = await ask("입력", [field, { label: "둘째", value: "둘" }], "확인")
  assert.deepEqual(pair, ["하나", "둘"])
  assert.deepEqual(fields, [0, 1])
  // @ts-expect-error 두 칸의 응답에서 세 번째 값을 읽을 수 없다.
  assert.equal(pair?.[2], undefined)
  const module = withDefault({ validate: raw => ({ ok: true, value: raw }), run: () => ({}) }, "기본 화면")
  let calls = 0
  const ctx = {
    id: "sample", settings: {},
    async execute() {
      calls++
      return { ok: true as const, id: "sample", version: "0.0.1", data: { text: "완료" } }
    },
  }
  assert.deepEqual(await module.interactive!(ctx), { kind: "cancelled" })
  assert.equal(calls, 0)
  assert.deepEqual(await module.interactive!(ctx), { kind: "done" })
  assert.equal(calls, 1)
  assert.equal(alerts.at(-1), "완료")
  assert.equal(decisions.length, 0)
})

test("표와 행을 모두 지원하는 경우에만 표를 선택한다", t => {
  t.after(() => {
    Reflect.deleteProperty(globalThis, "UITable")
    Reflect.deleteProperty(globalThis, "UITableRow")
  })
  assert.equal(tableAvailable(), false)
  Object.assign(globalThis, { UITable: class {} })
  assert.equal(tableAvailable(), false)
  Object.assign(globalThis, { UITableRow: class {} })
  assert.equal(tableAvailable(), true)
})
