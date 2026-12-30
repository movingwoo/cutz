import { test } from "node:test"
import assert from "node:assert/strict"
import type { Action } from "../../contracts/module.ts"
import type { Dictionary } from "../../contracts/request.ts"
import spec from "./index.ts"
import manifest from "./manifest.json" with { type: "json" }
import { maxHeight, plan, type Plan } from "./overlap.ts"
import { interactive } from "./ui.ts"

const id = "stitch-screenshots"
const range = (start: number, count: number) => Array.from({ length: count }, (_, i) => start + i)
const groups = [range(1, 8), range(4, 8), range(8, 8)]
const frame = (rows: number[]) => [90, 91, ...rows, 98, 99]

function merged(rows: number[][]) {
  const { cuts } = plan(rows)
  return rows.flatMap((r, i) => r.slice(cuts[i - 1]?.top ?? 0, r.length - (cuts[i]?.bottom ?? 0)))
}

test("사전 호출에서 고정 상하단을 제외하고 5행과 4행의 겹침을 한 번씩만 남긴다", async () => {
  for (const rows of [groups, groups.map(frame)]) {
    const input = spec.validate({ rows })
    assert.ok(input.ok)
    const data = await spec.run(input.value, { id, settings: {}, random: () => assert.fail() })
    assert.deepEqual(data.overlaps, [5, 4])
    assert.deepEqual(data.review, [])
    assert.deepEqual(merged(rows), rows === groups ? range(1, 15) : frame(range(1, 15)))
  }
})

test("미일치, 동일 사진, 단색, 반복 후보, 한쪽에서만 반복된 문구는 자르지 않는다", () => {
  for (const rows of [
    [[1, 2, 3], [4, 5, 6]],
    [groups[0], groups[0]],
    [[1, 0, 0, 0, 0], [0, 0, 0, 0, 2]],
    [[8, 1, 2, 1, 2], [1, 2, 1, 2, 9]],
    [[8, 1, 2, 3, 4, 1, 2, 3], [1, 2, 3, 9]],
    [[8, 1, 2, 3], [1, 2, 3, 4, 1, 2, 3, 9]],
    [frame([1, 2, 3]), frame([4, 5, 6])],
    [[1], [1]],
  ]) {
    assert.deepEqual(plan(rows), { overlaps: [0], review: [1], cuts: [{ bottom: 0, top: 0 }] })
    assert.deepEqual(merged(rows), rows.flat())
  }
})

test("모호한 경계만 표시하고 나머지 경계는 유지한다", () => {
  const rows = [groups[0], groups[1], groups[1], groups[2], range(31, 10)]
  assert.deepEqual(plan(rows).overlaps, [5, 0, 4, 0])
  assert.deepEqual(plan(rows).review, [2, 4])
})

test("높이와 겹침이 서로 다른 10장을 입력 순서대로 복원한다", () => {
  const rows = Array.from({ length: 10 }, (_, i) => frame(range(500 * i, 790 + 10 * i)))
  assert.deepEqual(plan(rows).review, [])
  assert.deepEqual(merged(rows), frame(range(0, 5380)))
  const repeated = [1, ...Array(maxHeight - 1).fill(0)]
  assert.deepEqual(plan([repeated, [...repeated].reverse()]).review, [1])
})

test("행 배열 2~10개만 허용하고 비정상 값과 추가 필드를 거부한다", () => {
  const invalid: Dictionary[] = [{}, { rows: groups, image: "x" }]
  for (const rows of [null, [], [groups[0]], Array(11).fill([3]), [[], [1]], [2, 3],
    [[0], [true]], [[1], ["3"]], [[1], [0.5]], [[NaN], [1]], [[Infinity], [1]], [[2 ** 53], [1]],
    [[1], Array(maxHeight + 1).fill(0)]]) invalid.push({ rows })
  for (const raw of invalid) assert.deepEqual(spec.validate(raw), { ok: false })
  assert.ok(spec.validate({ rows: Array(10).fill(range(0, maxHeight)) }).ok)
})

const png = "iVBORw0KGgo="
const submitted = { rows: groups }
async function play({
  photos = [] as (string | null | Error)[],
  choices = [] as number[],
  added = [] as unknown[],
  events = [] as unknown[],
  broken = false,
  fail = false,
  saved = true,
  denied = false,
} = {}) {
  const actions: Action[] = [], messages: string[] = [], previews: Plan[] = [], writes: string[] = []
  const photoRequests: string[] = [], photoResults: boolean[] = []
  const names: string[] = []
  let picks = 0, closed = 0, opened = 0, orders = 0
  const result = await interactive({
    id, settings: {},
    async execute(raw, action) {
      assert.deepEqual(raw, submitted)
      actions.push(action)
      if (fail) return { ok: false, error: { code: "BUSY", message: "사용 중" } }
      return { ok: true, id, version: manifest.version, data: plan(groups) }
    },
  }, {
    async pickPhoto() {
      assert.equal(closed, 1, "첫 화면을 닫은 후에만 사진 보관함을 연다")
      const photo = photos[picks++]
      if (photo instanceof Error) throw photo
      return photo
    },
    async choose(_, _text, labels) {
      assert.deepEqual(labels, ["선택 완료", "사진 추가"])
      return choices.shift() ?? 0
    },
    async openImagePage() {
      if (broken) throw Error("offline")
      opened++
      return {
        async call(method, ...args) {
          if (method === "add") {
            names.push(String(args[0]))
            return added.length ? added.shift() : true
          }
          if (method === "order") orders++
          if (method === "preview") previews.push(args[0] as Plan)
          if (method === "photoResult") photoResults.push(args[0] === true)
          return true
        },
        async next() { return events.shift() ?? null },
        async close() { closed++ },
      }
    },
    async savePhoto(data) {
      assert.equal(opened, closed + 1, "편집 화면을 닫기 전에 저장을 요청한다")
      photoRequests.push(data)
      if (denied) throw Error("denied")
    },
    async exportPNG(data, name) {
      assert.equal(opened, closed)
      assert.match(name, /\.png$/)
      writes.push(data)
      return saved
    },
    async show(_, message) { messages.push(message); return false },
    async confirm(_, message, label) {
      assert.equal(label, "다시 선택")
      messages.push(message)
      return picks < photos.length
    },
  })
  assert.equal(opened, closed)
  return { result, actions, previews, writes, photoRequests, photoResults, messages, picks, names, orders }
}

test("사진 저장은 미리보기에서 한 번만 요청하고 파일 앱을 열지 않는다", async () => {
  const outcome = await play({ events: [submitted, { photo: png }, { photo: png }, png] })
  assert.equal(outcome.result.kind, "done")
  assert.deepEqual(outcome.photoRequests, [png])
  assert.deepEqual(outcome.photoResults, [true])
  assert.deepEqual(outcome.writes, [])
  assert.equal(outcome.actions.length, 1)
})

test("사진 저장 실패 시 자동 재시도하지 않고 사용자가 직접 선택한 경우에만 PNG를 내보낸다", async () => {
  for (const file of [false, true]) {
    const outcome = await play({ denied: true, events: [submitted, { photo: png }, file ? png : null] })
    assert.equal(outcome.result.kind, file ? "done" : "cancelled")
    assert.deepEqual(outcome.photoRequests, [png])
    assert.deepEqual(outcome.photoResults, [false])
    assert.deepEqual(outcome.writes, file ? [png] : [])
    assert.equal(outcome.actions.length, 1)
  }
})

test("병합 전 또는 형식이 잘못된 저장 요청은 사진과 파일에 쓰지 않는다", async () => {
  for (const events of [[{ photo: png }], [submitted, { photo: "invalid" }], [submitted, { photo: png, rows: groups }]]) {
    const outcome = await play({ events: [...events] })
    assert.equal(outcome.result.kind, "cancelled")
    assert.deepEqual(outcome.photoRequests, [])
    assert.deepEqual(outcome.writes, [])
    assert.equal(outcome.actions.length, events.length - 1)
  }
})

test("다중 선택은 별도 선택기 없이 진행하고 사진, 미리보기, 저장 단계 취소를 재시도하지 않는다", async () => {
  for (const options of [{}, { events: [submitted] }, { events: [submitted, png], saved: false }]) {
    const outcome = await play(options)
    assert.equal(outcome.result.kind, "cancelled")
    assert.equal(outcome.picks, 0)
    assert.deepEqual(outcome.photoRequests, [])
    assert.equal(outcome.actions.length, options.events ? 1 : 0)
    assert.equal(outcome.writes.length, options.saved === false ? 1 : 0)
    assert.deepEqual(outcome.messages, [])
  }
})

test("한 장씩 선택할 때 맞지 않는 사진만 다시 고르고 순서 확인 뒤 한 번 내보낸다", async () => {
  const outcome = await play({
    photos: [png, png, png, png], choices: [1, 0],
    added: [true, "너비 또는 방향이 다릅니다.", true, true],
    events: ["pick-photos", submitted, png, png],
  })
  assert.deepEqual(outcome.messages, ["너비 또는 방향이 다릅니다."])
  assert.deepEqual(outcome.names, ["스크린샷 1", "스크린샷 2", "스크린샷 2", "스크린샷 3"])
  assert.equal(outcome.orders, 1)
  assert.deepEqual(outcome.previews, [plan(groups)])
  assert.deepEqual(outcome.writes, [png])
  assert.equal(outcome.result.kind, "done")
  assert.deepEqual(outcome.actions, [{ kind: "submit", sequence: 1 }])
})

test("한 장씩 선택 중 취소와 권한 오류에서는 병합과 저장을 생략한다", async () => {
  for (const photos of [[null], [png, null], [png, png], [new Error("cancelled")], [new Error("denied")]]) {
    const result = await play({ photos, choices: [-1], events: ["pick-photos", submitted, png] })
    assert.equal(result.result.kind, "cancelled")
    assert.equal(result.picks, photos.length)
    assert.equal(result.orders, 0)
    assert.deepEqual(result.actions, [])
    assert.deepEqual(result.writes, [])
    assert.equal(result.messages.length, String(photos[0]).includes("denied") ? 1 : 0)
  }
})

test("사진을 10장 고르면 추가 요청 없이 정렬 화면을 연다", async () => {
  const outcome = await play({ photos: Array(10).fill(png), choices: Array(8).fill(1), events: ["pick-photos"] })
  assert.equal(outcome.picks, 10)
  assert.equal(outcome.orders, 1)
  assert.deepEqual(outcome.actions, [])
})

test("사용자가 다시 제출한 순서만 다음 실행으로 처리한다", async () => {
  const outcome = await play({ events: [submitted, submitted, png] })
  assert.deepEqual(outcome.actions, [{ kind: "submit", sequence: 1 }, { kind: "retry", sequence: 2 }])
  assert.deepEqual(outcome.writes, [png])
})

test("화면 불가, 잘못된 응답, 실행 실패는 내보내지 않는다", async () => {
  for (const options of [{ broken: true }, { events: [png] }, { events: ["pick-photos"], photos: [png], added: [null] }]) {
    const outcome = await play(options)
    assert.equal(outcome.result.kind, "cancelled")
    assert.match(outcome.messages[0], /저장하지 않았습니다/)
    assert.deepEqual(outcome.actions, [])
    assert.deepEqual(outcome.writes, [])
  }
  const outcome = await play({ fail: true, events: [submitted, png] })
  assert.equal(outcome.result.kind, "failed")
  assert.deepEqual(outcome.previews, [])
  assert.deepEqual(outcome.writes, [])
})
