import { test } from "node:test"
import assert from "node:assert/strict"
import type { InteractiveContext } from "../../contracts/module.ts"
import type { Dictionary, RunError } from "../../contracts/request.ts"
import spec from "./index.ts"
import manifest from "./manifest.json" with { type: "json" }
import type { LotsData, Ticket } from "./rules.ts"
import { interactive, type LotsUI } from "./ui.ts"

const id = "draw-lots"
const initial = { count: 3, winners: 1 }
const example: LotsData = {
  tickets: [
    { number: 1, result: "꽝" },
    { number: 2, result: "당첨" },
    { number: 3, result: "꽝" },
  ],
  text: "1번 꽝, 2번 당첨, 3번 꽝",
}

test("2~20명 모든 조합에서 연속 번호, 당첨 수, 요약과 난수 호출 수가 일치한다", async () => {
  for (let count = 2; count <= 20; count++) {
    for (let winners = 1; winners < count; winners++) {
      const input = spec.validate({ count, winners })
      assert.ok(input.ok)
      let calls = 0
      const data = await spec.run(input.value, {
        id,
        settings: {},
        random: () => [0, 0.4, 1 - Number.EPSILON][calls++ % 3],
      })
      assert.equal(calls, count - 1)
      assert.deepEqual(
        data.tickets.map((t) => t.number),
        Array.from({ length: count }, (_, i) => i + 1),
      )
      assert.equal(data.tickets.filter((t) => t.result === "당첨").length, winners)
      assert.equal(data.tickets.filter((t) => t.result === "꽝").length, count - winners)
      assert.equal(data.text, data.tickets.map((t) => t.number + "번 " + t.result).join(", "))
    }
  }
})

test("3명 중 한 명이 당첨되는 여섯 가지 교환 경로에서 각 번호가 두 번씩 당첨된다", async () => {
  const counts = [0, 0, 0]
  for (const first of [0.1, 0.5, 0.9]) {
    for (const second of [0.1, 0.9]) {
      const samples = [first, second]
      const data = await spec.run(initial, { id, settings: {}, random: () => samples.shift()! })
      if (first === 0.9 && second === 0.1) assert.deepEqual(data, example)
      counts[data.tickets.findIndex((t) => t.result === "당첨")]++
    }
  }
  assert.deepEqual(counts, [2, 2, 2])
})

test("사전의 두 숫자는 필수다. 누락, 추가 키, 문자열, 범위 밖의 값, 소수는 거절한다", () => {
  const invalid: Dictionary[] = [{}, { count: 3 }, { winners: 1 }, { ...initial, extra: true }]
  for (const count of [null, 0, 1, 21, 2.5, Infinity, NaN, "3", true, [3], {}]) invalid.push({ count, winners: 1 })
  for (const winners of [null, -1, 0, 3, 4, 1.5, "1", false, [1], {}]) invalid.push({ count: 3, winners })
  for (const raw of invalid) assert.deepEqual(spec.validate(raw), { ok: false })
})

async function play(
  overrides: Partial<LotsUI> = {},
  choices: (number | "all" | "cancel")[] = [],
  failure?: RunError,
) {
  const boards: Ticket[][] = []
  const menus: { numbers: number[]; opened: Ticket[] }[] = []
  const summaries: Ticket[][] = []
  let calls = 0,
    draws = 0
  const ctx: InteractiveContext<LotsData> = {
    id,
    settings: {},
    async execute(raw, action) {
      assert.equal(++calls, 1)
      assert.deepEqual(action, { kind: "submit", sequence: 1 })
      assert.deepEqual(raw, initial)
      if (failure) return { ok: false, id, error: failure }
      const data = await spec.run(initial, { id, settings: {}, random: () => [0.9, 0.1][draws++] })
      return { ok: true, id, version: manifest.version, data }
    },
  }
  const exit = await interactive(ctx, {
    async ask(defaults) {
      assert.deepEqual(defaults, initial)
      return defaults
    },
    async board(tickets) {
      boards.push(tickets)
      return "completed"
    },
    async pick(numbers, opened) {
      menus.push({ numbers, opened })
      assert.ok(choices.length, "예상하지 않은 선택 화면")
      return choices.shift()!
    },
    async showAll(tickets) {
      summaries.push(tickets)
    },
    ...overrides,
  })
  assert.equal(choices.length, 0)
  assert.equal(draws, failure ? 0 : calls * 2)
  return { exit, boards, menus, summaries, calls }
}

test("입력 직후 한 번 섞은 카드판 하나만 열고 추가 메뉴나 결과 창을 띄우지 않는다", async () => {
  assert.deepEqual(await play(), {
    exit: { kind: "done" }, boards: [example.tickets], menus: [], summaries: [], calls: 1,
  })
})

test("열린 판을 닫으면 남은 제비를 공개하거나 메뉴를 다시 열지 않는다", async () => {
  const result = await play({ board: async () => "closed" })
  assert.deepEqual(result.exit, { kind: "cancelled" })
  assert.equal(result.calls, 1)
  assert.deepEqual(result.menus, [])
  assert.deepEqual(result.summaries, [])
})

const unavailable: Partial<LotsUI> = { board: async () => "unavailable" }

test("화면을 열지 못해도 기본 메뉴에서 같은 번호와 결과를 유지하고 남은 번호만 고른다", async () => {
  const result = await play(unavailable, [2, 2, 3, 1])
  const [, b, c] = example.tickets
  assert.deepEqual(result.menus, [
    { numbers: [1, 2, 3], opened: [] },
    { numbers: [1, 3], opened: [b] },
    { numbers: [1, 3], opened: [b] },
    { numbers: [1], opened: [b, c] },
  ])
  assert.deepEqual(result.exit, { kind: "done" })
  assert.deepEqual(result.summaries, [example.tickets])
})

test("기본 메뉴에서도 전체 확인은 한 번에 공개하고 취소는 나머지를 숨긴다", async () => {
  const all = await play(unavailable, [2, "all"])
  assert.deepEqual(all.summaries, [example.tickets])
  assert.equal(all.calls, 1)
  const cancel = await play(unavailable, [2, "cancel"])
  assert.deepEqual(cancel.exit, { kind: "cancelled" })
  assert.deepEqual(cancel.summaries, [])
})

test("입력 취소 시 실행하지 않고, 실행이 실패하면 아무 화면도 열지 않는다", async () => {
  const empty = { boards: [], menus: [], summaries: [] }
  assert.deepEqual(await play({ ask: async () => null }), { ...empty, calls: 0, exit: { kind: "cancelled" } })
  const error: RunError = { code: "BUSY", message: "사용 중" }
  assert.deepEqual(await play({}, [], error), { ...empty, calls: 1, exit: { kind: "failed", error } })
})
