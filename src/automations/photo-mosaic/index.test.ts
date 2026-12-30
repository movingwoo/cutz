import { test } from "node:test"
import assert from "node:assert/strict"
import type { Dictionary } from "../../contracts/request.ts"
import spec from "./index.ts"
import { interactive } from "./ui.ts"
import manifest from "./manifest.json" with { type: "json" }

const { id, version } = manifest
const region = { x: 10, y: 20, width: 50, height: 40 }
const input = { width: 300, height: 200, regions: [region], blockSize: 24 }
const expected = { regions: [region], blockSize: 24 }
const png = "iVBORw0KGgo="

test("사전 호출에서 원본 경계로 자르고 이미지나 화면 크기를 반환하지 않는다", async () => {
  for (const blockSize of [8, 12, 24, 32, 48, 117, 193, 256]) {
    const raw = {
      ...input, blockSize, regions: [
        { x: -10, y: -15, width: 23, height: 63 },
        { x: 299, y: 190, width: 20, height: 100 },
        region, { ...region, x: 300 }, { ...region, width: 0 }, { ...region, y: -40 },
      ],
    }
    const before = structuredClone(raw)
    const valid = spec.validate(raw)
    assert.ok(valid.ok)
    const result = await spec.run(valid.value, { id, settings: {}, random: () => assert.fail() })
    assert.deepEqual(result, {
      blockSize, regions: [
        { x: 0, y: 0, width: 13, height: 48 }, { x: 299, y: 190, width: 1, height: 10 }, region,
      ],
    })
    assert.deepEqual(raw, before)
  }
})

test("유효 영역 없음, 잘못된 픽셀 좌표·칸 크기, 추가 필드를 거절한다", () => {
  const invalid: Dictionary[] = [{}, { ...input, data: png }, { ...input, width: 0 },
    { ...input, height: -1 }, { ...input, regions: false }, { ...input, regions: [] },
    { ...input, regions: [{ ...region, x: -60 }, { ...region, height: 0 }] }]
  for (const v of [true, "24", 24.5, 0, null, 7, 257, 2 ** 53]) invalid.push({ ...input, blockSize: v })
  for (const r of [null, {}, true, { ...region, x: NaN }, { ...region, width: -10 },
    { ...region, height: 1.5 }, { ...region, y: Infinity }, { ...region, file: "x" }])
    invalid.push({ ...input, regions: [region, r] })
  for (const raw of invalid) assert.deepEqual(spec.validate(raw), { ok: false })
})

test("브러시의 점과 연속된 획을 사각형과 함께 처리하고 잘못된 반지름과 좌표를 거절한다", async () => {
  const point = { x: 0, y: 199 }
  const dot = { radius: 12, points: [point] }
  const line = { radius: 30, points: [point, { x: 299, y: 0 }] }
  const regions = [dot, region, line]
  const result = spec.validate({ ...input, regions })
  assert.ok(result.ok)
  assert.deepEqual(await spec.run(result.value, { id, settings: {}, random: () => assert.fail() }), {
    regions, blockSize: input.blockSize,
  })
  for (const radius of [0, -1, 2.5, "24", null])
    assert.equal(spec.validate({ ...input, regions: [{ ...dot, radius }] }).ok, false)
  for (const points of [null, [], [null], [{ x: 300, y: 0 }], [{ x: 2, y: -1 }], [{ ...point, data: "x" }]])
    assert.equal(spec.validate({ ...input, regions: [{ ...dot, points }] }).ok, false)
})

async function play({
  photo = "one" as string | null | Error, load = true as boolean | null, broken = false,
  parts = [] as string[], ready = "ready" as unknown,
  message = input as unknown, encode = png as string | boolean | null,
  reject = false, denied = false, lost = false,
} = {}) {
  const events: string[] = [], notices: string[] = []
  const exit = await interactive({
    id, settings: {},
    async execute(raw, action) {
      events.push("execute")
      assert.deepEqual(raw, input)
      assert.deepEqual(action, { kind: "submit", sequence: 1 })
      if (reject) return { ok: false, error: { code: "BUSY", message: "사용 중" } }
      return { ok: true, id, version, data: expected }
    },
  }, {
    async pickPhoto() {
      events.push("pick")
      if (photo instanceof Error) throw photo
      return photo
    },
    async openImagePage() {
      events.push("open")
      if (broken) throw Error("화면 준비 실패")
      let opening = true
      return {
        async call(method, ...args) {
          events.push(method)
          if (method === "load") {
            assert.equal(typeof args[0], "string")
            parts.push(String(args[0]))
            assert.ok(parts.at(-1)!.length <= 512 * 1024)
            assert.equal(args[1], parts.join("") === photo)
            return load
          }
          if (method === "encode") {
            assert.deepEqual(args, [expected])
            return encode
          }
          assert.equal(method, "finish")
          if (lost) throw Error("closed")
          if (args[0]) notices.push(String(args[0]))
          return true
        },
        async next() {
          if (opening) {
            opening = false
            events.push("present")
            return ready
          }
          events.push("next")
          if (message instanceof Error) throw message
          return message
        },
        async close() { events.push("close") },
      }
    },
    async savePhoto(data) {
      events.push("save")
      assert.equal(data, png)
      if (denied) throw Error("권한 거부")
    },
    async show(_, text) { notices.push(text); return false },
  })
  return { events, notices, kind: exit.kind }
}

test("바로 한 장을 고르고 선택 취소나 접근 거부 시 화면과 실행을 생략한다", async () => {
  for (const photo of [null, new Error("cancelled"), new Error("선택 취소")])
    assert.deepEqual(await play({ photo }), { events: ["pick"], notices: [], kind: "cancelled" })
  const denied = await play({ photo: new Error("denied") })
  assert.deepEqual(denied.events, ["pick"])
  assert.match(denied.notices[0], /사진 접근 권한/)
})

test("편집기를 열지 못하면 기본 메뉴에서 안내하고 사진을 쓰지 않는다", async () => {
  const { events, notices, kind } = await play({ broken: true })
  assert.equal(kind, "cancelled")
  assert.deepEqual(events, ["pick", "open"])
  assert.match(notices[0], /저장하지 않았습니다/)
})

test("표시 도중 창이 닫히거나 준비 신호가 틀리면 사진을 보내지 않는다", async () => {
  for (const ready of [null, input, "save"]) {
    const result = await play({ ready })
    assert.deepEqual(result, { kind: "cancelled", events: ["pick", "open", "present", "close"], notices: [] })
  }
})

test("화면이 열린 뒤에만 사진을 나눠 보내고 중간에 닫으면 즉시 멈춘다", async () => {
  const photo = "a".repeat(1024 * 1024) + "end"
  const parts: string[] = []
  const outcome = await play({ photo, parts })
  assert.equal(outcome.kind, "done")
  assert.deepEqual(outcome.events.slice(0, 7), ["pick", "open", "present", "load", "load", "load", "next"])
  assert.equal(parts.join(""), photo)
  const closed = await play({ photo, load: null, message: null })
  assert.deepEqual(closed.events, ["pick", "open", "present", "load", "close"])
  assert.deepEqual(closed.notices, [])
  assert.match((await play({ photo, load: false })).notices[0], /전달하지 못했습니다/)
})

test("저장 전 닫기와 잘못된 응답은 실행하지 않는다", async () => {
  for (const message of [null, png, [input]]) {
    const outcome = await play({ message })
    assert.deepEqual(outcome.events, ["pick", "open", "present", "load", "next", "close"])
    assert.equal(outcome.kind, "cancelled")
  }
})

test("편집 도중 화면 오류는 사용 가능한 화면 한 곳에만 알린다", async () => {
  for (const lost of [false, true]) {
    const { events, notices, kind } = await play({ message: new Error("view failed"), lost })
    assert.equal(kind, "cancelled")
    assert.deepEqual(events, ["pick", "open", "present", "load", "next", "finish", "close"])
    assert.equal(notices.length, 1)
    assert.match(notices[0], lost ? /저장하지 않았습니다/ : /편집 화면/)
  }
})

test("중복 저장 없이 한 번 요청하고 응답을 잃어도 다시 쓰지 않는다", async () => {
  for (const lost of [true, false]) {
    const outcome = await play({ lost })
    assert.equal(outcome.kind, "done")
    assert.deepEqual(outcome.events, ["pick", "open", "present", "load", "next", "execute", "encode", "save", "finish", "close"])
    assert.deepEqual(outcome.notices, [])
  }
})

test("실행 실패, 변환 실패, 변환 도중 화면 종료 시 저장하지 않는다", async () => {
  const failed = await play({ reject: true })
  assert.equal(failed.kind, "failed")
  assert.equal(failed.events.includes("encode"), false)
  for (const encode of [null, false, "invalid"]) {
    const result = await play({ encode })
    assert.equal(result.events.includes("save"), false)
    assert.equal(result.kind, "cancelled")
    assert.equal(result.notices.length, encode === null ? 0 : 1)
  }
})

test("추가 권한이 없으면 편집 화면에서 안내하고 자동 재시도하지 않는다", async () => {
  const { kind, events, notices } = await play({ denied: true })
  assert.equal(kind, "cancelled")
  assert.equal(events.filter(e => e === "save").length, 1)
  assert.match(notices[0], /사진 추가 권한/)
})
