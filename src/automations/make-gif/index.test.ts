import assert from "node:assert/strict"
import { test } from "node:test"
import type { Dictionary } from "../../contracts/request.ts"
import { frame, gifParts, quantize } from "./gif.ts"
import spec from "./index.ts"
import manifest from "./manifest.json" with { type: "json" }
import { interactive } from "./ui.ts"

const { id, version } = manifest
const input = { count: 3, mode: "pingpong", seconds: 0.2 }
const plan = { order: [1, 2, 3, 2], seconds: 0.2 }
const context = { id, settings: {}, random: () => assert.fail() }

test("모든 장수·재생 방식에서 1부터 시작하고 왕복 양 끝은 한 번씩만 표시한다", async () => {
  for (let count = 2; count <= 60; count++) {
    const forward = Array.from({ length: count }, (_, i) => i + 1)
    const reverse = [...forward].reverse()
    const pingpong = [...forward, ...reverse.slice(1, -1)]
    for (const [mode, order] of Object.entries({ forward, reverse, pingpong })) {
      const seconds = (count % 20 + 1) / 10
      const valid = spec.validate({ count, mode, seconds })
      assert.ok(valid.ok)
      assert.deepEqual(await spec.run(Object.freeze(valid.value), context), { order, seconds })
    }
    assert.equal(pingpong.length, 2 * count - 2)
    assert.ok(pingpong.every((n, i) => n !== pingpong[(i + 1) % pingpong.length]))
  }
})

test("사진 데이터, 추가 필드, 잘못된 장수·방향·간격은 받지 않는다", () => {
  const invalid: Dictionary[] = [{}, { count: 3 }, { ...input, photos: ["사진"] }, { ...input, mode: "loop" }]
  for (const count of [1, 61, 2.5, "3", true, null, NaN]) invalid.push({ ...input, count })
  for (const seconds of [0, -1, 0.09, 0.15, 2.1, "0.5", null, true, NaN, Infinity]) invalid.push({ ...input, seconds })
  for (const raw of invalid) assert.deepEqual(spec.validate(raw), { ok: false })
})

test("여백과 단색을 보존하고 색상표, 무한 반복, 지연 시간, 끝 표식을 GIF89a에 기록한다", () => {
  const colors = [[255, 255, 255], [20, 48, 85], [255, 91, 8], [0, 0, 0]]
  const { pixels, palette } = quantize(new Uint8ClampedArray(colors.flatMap(rgb => [...rgb, 255])))
  assert.equal(pixels[0], 0)
  for (const [i, color] of pixels.entries()) assert.deepEqual([...palette.slice(3 * color, 3 * color + 3)], colors[i])
  const white = quantize(new Uint8ClampedArray(16).fill(255))
  assert.deepEqual([...white.pixels], [0, 0, 0, 0])
  const a = frame(2, 2, pixels, palette), b = frame(2, 2, white.pixels, white.palette)
  const parts = gifParts(2, 2, [a, b], [2, 1], 1.9)
  const bytes = Buffer.concat(parts)
  assert.equal(bytes.toString("ascii", 0, 6), "GIF89a")
  assert.equal(bytes.readUInt16LE(6), 2)
  assert.equal(bytes.readUInt16LE(8), 2)
  assert.equal(bytes.toString("ascii", 16, 27), "NETSCAPE2.0")
  assert.equal(bytes.readUInt16LE(29), 0)
  assert.equal(bytes.readUInt16LE(36), 190)
  assert.equal(parts[5], b)
  assert.equal(parts[7], a)
  assert.equal(bytes.at(-1), 0x3b)
})

async function play({
  messages = [input, "encoded", "shared"] as unknown[], paths = ["a", "b", "c"] as string[] | Error,
  broken = false, fail = false, load = true as boolean | null,
} = {}) {
  const events: string[] = [], alerts: string[] = []
  let visible = false
  const result = await interactive({
    id, settings: {},
    async execute(raw, action) {
      events.push("execute")
      assert.deepEqual(raw, input)
      assert.deepEqual(action, { kind: "submit", sequence: 1 })
      if (fail) return { ok: false, error: { code: "BUSY", message: "사용 중" } }
      return { ok: true, id, version, data: plan }
    },
  }, {
    async openImagePage(options) {
      assert.ok(options.shareFiles)
      events.push("open")
      if (broken) throw Error("closed")
      return {
        async next() {
          visible = true
          events.push("next")
          return messages.shift() ?? null
        },
        async call(method, ...args) {
          assert.ok(visible)
          events.push(method)
          if (method === "encode") assert.deepEqual(args, [plan])
          if (method === "load") return load
          if (method === "stop") alerts.push(String(args[0]))
          return true
        },
        async close() { visible = false; events.push("close") },
      }
    },
    async show(_, message) { alerts.push(message); return false },
    async pickFiles() {
      assert.ok(!visible)
      events.push("files")
      if (paths instanceof Error) throw paths
      return paths
    },
    readPhoto(path) { events.push(path); return "PNG" },
  })
  return { events, alerts, kind: result.kind }
}

test("첫 화면에서 사용자 입력을 기다리고 GIF 파일을 한 번만 공유한다", async () => {
  const result = await play()
  assert.equal(result.kind, "done")
  assert.deepEqual(result.events, [
    "open", "next", "execute", "encode", "next", "share", "next", "close",
  ])
  assert.deepEqual(result.alerts, [])
})

test("창을 닫거나 예상 밖의 신호를 받아도 선택·실행·저장을 반복하지 않는다", async () => {
  for (const message of [null, "ready", { ...input, file: "x" }]) {
    const result = await play({ messages: [message] })
    assert.deepEqual(result.events, ["open", "next", "close"])
  }
  for (const message of [null, input, "error", "shared"]) {
    const result = await play({ messages: [input, message] })
    assert.equal(result.kind, "cancelled")
    assert.equal(result.events.includes("share"), false)
    assert.equal(result.events.filter(e => e === "execute").length, 1)
  }
  const failed = await play({ fail: true })
  assert.equal(failed.kind, "failed")
  assert.deepEqual(failed.alerts, ["사용 중"])
  assert.equal(failed.events.includes("encode"), false)
})

test("공유 시트 취소, 창 닫기, 중복 인코딩 신호 후 자동 재시도하지 않는다", async () => {
  for (const message of ["cancelled", null, "encoded"]) {
    const result = await play({ messages: [input, "encoded", message, "shared"] })
    assert.equal(result.kind, "cancelled")
    assert.equal(result.events.filter(e => e === "share").length, 1)
    assert.deepEqual(result.alerts, [])
  }
})

test("화면 준비 실패 시 기존 단축어를 안내하고 자동 실행하지 않는다", async () => {
  const result = await play({ broken: true })
  assert.deepEqual(result.events, ["open"])
  assert.match(result.alerts[0], /기존 GIF 만들기 단축어/)
})

test("파일 앱은 요청한 경우만 열고 준비된 화면에 다음 사진 한 장씩만 전송한다", async () => {
  const result = await play({ messages: ["files", "ready", "next", "next", input, "encoded", "shared"] })
  assert.deepEqual(result.events, [
    "open", "next", "close", "files", "open", "next", "a", "load", "next", "b", "load", "next", "c", "load",
    "next", "execute", "encode", "next", "share", "next", "close",
  ])
  for (const paths of [[], ["a"], Array(61).fill("a"), new Error("취소"), new Error("denied")]) {
    const cancelled = await play({ paths, messages: ["files"] })
    assert.deepEqual(cancelled.events, ["open", "next", "close", "files"])
    assert.equal(cancelled.kind, "cancelled")
  }
  for (const ready of [null, "next", input]) {
    const ended = await play({ messages: ["files", ready] })
    assert.ok(!ended.events.includes("a"))
  }
  for (const load of [true, false, null]) {
    const ended = await play({ messages: ["files", "ready", "ready", input], load })
    assert.ok(!ended.events.includes("b"))
    assert.ok(!ended.events.includes("execute"))
  }
})
