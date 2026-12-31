import { test } from "node:test"
import assert from "node:assert/strict"
import type { Dictionary, Json } from "../../contracts/request.ts"
import type { InteractiveContext } from "../../contracts/module.ts"
import spec from "./index.ts"
import manifest from "./manifest.json" with { type: "json" }
import { routes, splitList, type Assignment, type LadderData } from "./rules.ts"
import { interactive } from "./ui.ts"

const { id, version } = manifest
const input = { names: ["민지", "준호", "수아"], results: ["커피 사기", "통과", "통과"] }
const assignments = [
  { name: "민지", slot: 2, result: "통과" },
  { name: "준호", slot: 1, result: "커피 사기" },
  { name: "수아", slot: 3, result: "통과" },
]

test("이름과 결과 앞뒤 공백을 제거하고 같은 결과도 별개로 유지한다", () => {
  const names = splitList(" 민지, 준호\r\n 수아 \n")
  assert.deepEqual(names, input.names)
  const raw = { names, results: [" 커피 사기 ", "통과", "통과 "] }
  assert.deepEqual(spec.validate(raw), { ok: true, value: input })
  assert.equal(raw.results[0], " 커피 사기 ")
  assert.deepEqual(splitList("민지,,준호\n\n수아"), ["민지", "", "준호", "", "수아"])
})

test("두 배열만 받으며 인원 범위, 길이, 빈칸, 중복 이름을 검사한다", () => {
  const invalid: Dictionary[] = [
    {}, { names: input.names }, { results: input.results }, { ...input, extra: 1 },
    { names: [], results: [] }, { names: ["민지"], results: ["통과"] },
    { names: Array.from({ length: 11 }, (_, i) => String(i)), results: Array(11).fill("통과") },
    { ...input, names: ["준호", "수아", " 준호 "] },
    { ...input, names: ["준호", "수아", "수아".normalize("NFD")] },
  ]
  for (const bad of [null, 3, "가나다", ["가", "나"], ["가", "나", "다", "라"], ["가", "  ", "다"], ["가", 2, "다"]]) {
    invalid.push({ ...input, names: bad }, { ...input, results: bad })
  }
  for (const raw of invalid) assert.deepEqual(spec.validate(raw), { ok: false })
})

// 오른쪽으로 이동한 경로에서만 가로선을 복원한 뒤 모든 출발점에서 직접 내려간다.
function walk(slots: number[]) {
  const paths = routes(slots)
  const columns = slots.map((_, i) => i)
  assert.equal(paths.length, slots.length)
  assert.ok(paths.every((path, i) => path[0] === i && path.length === paths[0].length))
  assert.ok(paths[0].length > 1)
  for (let row = 1; row < paths[0].length; row++) {
    const rungs = new Set<number>()
    for (const path of paths) {
      const left = path[row - 1]
      if (path[row] > left) {
        assert.ok(!rungs.has(left - 1) && !rungs.has(left + 1))
        rungs.add(left)
      }
    }
    for (let i = 0; i < columns.length; i++) {
      const col = columns[i]
      if (rungs.has(col)) columns[i]++
      else if (rungs.has(col - 1)) columns[i]--
      assert.equal(columns[i], paths[i][row])
    }
  }
  assert.deepEqual(columns.map((col) => col + 1), slots)
}

test("2~8명의 모든 추첨과 경로 46,232가지에서 각 도착 칸에 한 명씩 배정한다", async () => {
  let games = 0, permutations = 1
  for (let n = 2; n <= 8; n++) {
    permutations *= n
    const names = Array.from({ length: n }, (_, i) => (i + 1) + "번")
    const results = names.map((_, i) => i ? "통과" : "커피 사기")
    const seen = new Set<string>()
    for (let seed = 0; seed < permutations; seed++) {
      let code = seed, size = n
      const data = await spec.run({ names, results }, {
        id, settings: {},
        random() {
          const j = code % size
          code = Math.floor(code / size)
          return (j + 0.5) / size--
        },
      })
      assert.equal(size, 1)
      const slots = data.assignments.map(({ name, result, slot }, i) => {
        assert.equal(name, names[i])
        assert.equal(result, results[slot - 1])
        return slot
      })
      assert.equal(new Set(slots).size, n)
      walk(slots)
      seen.add(slots.join(","))
      games++
    }
    assert.equal(seen.size, permutations)
  }
  assert.equal(games, 46232)
})

test("9명과 10명의 정순·역순 배치와 똑같은 결과 문구도 구분한다", async () => {
  for (const n of [9, 10]) {
    const slots = Array.from({ length: n }, (_, i) => i + 1)
    walk(slots)
    walk(slots.slice().reverse())
    const request = spec.validate({ names: slots.map(String), results: Array(n).fill("통과") })
    assert.ok(request.ok)
    const data = await spec.run(request.value, { id, settings: {}, random: () => 1 - Number.EPSILON })
    assert.deepEqual(data.assignments.map((a) => a.slot), slots)
    assert.ok(data.assignments.every((a) => a.result === "통과"))
  }
})

async function play(mode: "all" | "close" | "cancel" | "dismiss" | "load" | "draw" | "fail") {
  let calls = 0, basic = 0, closed = false
  const frames: string[] = [], results: Assignment[][] = []
  const messages = [mode === "cancel" ? null : input, mode === "all" ? "complete" : null]
  const ctx: InteractiveContext<LadderData> = {
    id, settings: {},
    async execute(raw, action) {
      assert.deepEqual(action, { kind: "submit", sequence: 1 })
      assert.deepEqual(raw, input)
      assert.equal(++calls, 1)
      if (mode === "fail") return { ok: false, id, error: { code: "BUSY", message: "사용 중" } }
      const samples = [0.9, 0]
      const data = await spec.run(input, { id, settings: {}, random: () => samples.shift()! })
      assert.deepEqual(data, { assignments })
      return { ok: true, id, version, data }
    },
  }
  const exit = await interactive(ctx, {
    async open() {
      if (mode === "load") throw Error("화면 열기 실패")
      return {
        async next() {
          assert.ok(!closed && messages.length)
          return messages.shift()
        },
        async call(method: string, ...args: Json[]) {
          assert.ok(!closed)
          frames.push(method)
          if (method === "play") {
            assert.deepEqual(args, [assignments, routes([2, 1, 3])])
            if (mode === "draw") throw Error("판 그리기 실패")
            if (mode === "dismiss") return null
          }
          return true
        },
        async close() {
          assert.equal(closed, false)
          closed = true
        },
      }
    },
    async basicInput() { basic++; return input },
    async basicResults(data) {
      assert.ok(mode === "load" || closed)
      results.push(data)
      return { kind: "done" }
    },
  })
  assert.equal(calls, mode === "cancel" ? 0 : 1)
  assert.equal(closed, mode !== "load")
  return { exit: exit.kind, basic, frames, results }
}

test("시작 전 닫기는 추첨하지 않고, 판을 닫거나 전송 중 닫아도 추가 공개하지 않는다", async () => {
  const empty = { exit: "cancelled", basic: 0, frames: [], results: [] }
  assert.deepEqual(await play("cancel"), empty)
  for (const mode of ["dismiss", "close"] as const)
    assert.deepEqual(await play(mode), { ...empty, frames: ["play"] })
  assert.deepEqual(await play("all"), { ...empty, exit: "done", frames: ["play"] })
  assert.deepEqual(await play("fail"), { ...empty, exit: "failed", frames: ["stop"] })
})

test("처음 로딩 실패 때만 기본 입력을 열고, 판 표시 실패 시 같은 추첨을 기본 메뉴로 넘긴다", async () => {
  assert.deepEqual(await play("load"), { exit: "done", basic: 1, frames: [], results: [assignments] })
  assert.deepEqual(await play("draw"), { exit: "done", basic: 0, frames: ["play", "stop"], results: [assignments] })
})
