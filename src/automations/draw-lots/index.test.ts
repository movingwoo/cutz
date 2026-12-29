import { test } from "node:test"
import assert from "node:assert/strict"
import type { InteractiveContext } from "../../contracts/module.ts"
import type { Dictionary, RunError } from "../../contracts/request.ts"
import spec from "./index.ts"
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

async function play(choices: (number | "all" | "cancel")[], overrides: Partial<LotsUI> = {}, failure?: RunError) {
  const seen: number[][] = []
  const cards: Ticket[] = []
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
      return { ok: true, id, version: "0.0.1", data }
    },
  }
  const exit = await interactive(ctx, {
    async ask(defaults) {
      assert.deepEqual(defaults, initial)
      return defaults
    },
    async pick(numbers) {
      seen.push(numbers)
      assert.ok(choices.length, "선택 화면이 다시 열림")
      return choices.shift()!
    },
    async reveal(ticket) {
      cards.push({ ...ticket })
      return "next"
    },
    async confirmAll() {
      return "no"
    },
    async showAll(tickets) {
      summaries.push(tickets)
    },
    ...overrides,
  })
  assert.equal(choices.length, 0)
  assert.equal(draws, failure ? 0 : calls * 2)
  return { exit, seen, cards, summaries, calls }
}

test("2번부터 공개하고 중복 선택과 전체 보기 거절 후에도 처음 판을 유지한다", async () => {
  const result = await play([2, 2, "all", 3, 1])
  assert.deepEqual(result.exit, { kind: "done" })
  assert.deepEqual(result.seen, [[1, 2, 3], [1, 3], [1, 3], [1, 3], [1]])
  const [a, b, c] = example.tickets
  assert.deepEqual(result.cards, [b, c, a])
  assert.deepEqual(result.summaries, [example.tickets])
})

test("중간에 모두 공개하면 한 번 표시하고 종료한다", async () => {
  const result = await play([2, "all"], {
    async confirmAll() {
      return "yes"
    },
  })
  assert.deepEqual(result.exit, { kind: "done" })
  assert.deepEqual(result.cards, [example.tickets[1]])
  assert.deepEqual(result.summaries, [example.tickets])
})

test("입력 취소 시 실행하지 않고, 실행이 실패하면 아무 화면도 열지 않는다", async () => {
  const empty = { seen: [], cards: [], summaries: [] }
  assert.deepEqual(
    await play([], {
      async ask() {
        return null
      },
    }),
    { ...empty, calls: 0, exit: { kind: "cancelled" } },
  )
  const error: RunError = { code: "BUSY", message: "사용 중" }
  assert.deepEqual(await play([], {}, error), { ...empty, calls: 1, exit: { kind: "failed", error } })
})

test("번호 선택, 개별 공개, 전체 보기 확인에서 판을 취소하면 남은 결과를 숨긴다", async () => {
  for (const r of [
    await play([2, "cancel"]),
    await play([2], {
      async reveal() {
        return "cancel"
      },
    }),
    await play([2, "all"], {
      async confirmAll() {
        return "cancel"
      },
    }),
  ]) {
    assert.deepEqual(r.exit, { kind: "cancelled" })
    assert.equal(r.calls, 1)
    assert.deepEqual(r.summaries, [])
    assert.ok(r.cards.every((c) => c.number === 2))
  }
})
