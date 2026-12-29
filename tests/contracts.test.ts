import { test } from "node:test"
import assert from "node:assert/strict"
import { route } from "../src/host/route.ts"
import { dictionary } from "../src/sdk/validation.ts"
import { defineModule } from "../src/sdk/define-module.ts"

test("사전 우선, 구판·관리 명령·예약 ID 거절", () => {
  const request = { schema: 2, op: "run", id: "abc", input: {} }
  assert.deepEqual(route(request, { cutz: "other" }), request)
  assert.deepEqual(route(null, { cutz: "abc" }), { op: "interactive", id: "abc" })
  assert.deepEqual(route(undefined, {}), { op: "manage" })
  for (const value of [
    "abc",
    false,
    0,
    "",
    [],
    {},
    { ...request, schema: 1 },
    { ...request, op: "manage" },
    { ...request, id: "manager" },
    { ...request, input: [] },
    { ...request, extra: 0 },
  ])
    assert.throws(() => route(value, { cutz: "abc" }), { code: "INVALID_INPUT" })
  for (const query of [{ cutz: "host" }, { cutz: "a", extra: "1" }, { cutz: "../" }])
    assert.throws(() => route(null, query as Record<string, string>), { code: "INVALID_INPUT" })
})

test("모듈 정의와 JSON 검증", () => {
  const spec = defineModule({ validate: () => ({ ok: true, value: {} }), run: () => ({ text: "ok" }) })
  assert.ok(Object.isFrozen(spec))
  const loop: Record<string, unknown> = {}
  loop.self = loop
  for (const v of [loop, [], { v: NaN }, { v: undefined }, { v: () => 0 }, { v: new Date() }, { x: Array(2) }])
    assert.ok(!dictionary(v))
  assert.ok(dictionary({ v: [1, null, false, { text: "ok" }] }))
})
