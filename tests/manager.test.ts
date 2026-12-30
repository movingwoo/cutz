import { test } from "node:test"
import assert from "node:assert/strict"
import { device, fixture, bytes } from "./support.ts"
import { sample, definitions } from "./fixtures/modules.ts"
import { openInteractive, runOnce, editSettings } from "../src/host/execute.ts"
import { start } from "../src/host/entry.ts"
import { history } from "../src/host/logs.ts"
import { openManager } from "../src/host/manage.ts"
import { MANAGER } from "../src/contracts/package.ts"
import type { Admin } from "../src/contracts/manager.ts"
import { runContext } from "../src/host/context.ts"
import { restore } from "../src/packages/activate.ts"
import { approval } from "../src/packages/installer.ts"
import { messages } from "../src/packages/errors.ts"

test("Manager와 모듈의 승인 안내에는 이름과 버전만 표시하고 발행 번호는 숨긴다", () => {
  const { p } = device()
  for (const target of [MANAGER, sample]) {
    const previous = fixture(target).candidate
    const next = fixture(target, 9, undefined, { version: "1.0.1" }).candidate
    const { name, version, changes } = next.descriptor.manifest
    for (const message of [approval(p, next), approval(p, next, previous)]) {
      assert.ok(message.split("\n").includes(name + " " + version))
      assert.ok(message.includes(changes))
      assert.doesNotMatch(message, /발행 \d+/)
    }
  }
})

for (const bad of [
  "manager/state.json",
  "manager/state.previous.json",
  "manager/state.lock",
  "manager/installs/manager.js",
  "catalog/modules.json",
  "catalog/signed.json",
  "seen/manager/manager/latest.json",
]) {
  test("실행 중 관리 저장소 접근 0회 · " + bad, async () => {
    const d = device()
    d.install()
    d.files.set(bad, bytes("broken"))
    d.reads.length = 0
    await openInteractive(d.p, sample.id)
    const r = await runOnce(d.p, sample.id, { text: "입력" })
    assert.ok(r.ok && r.data.text === "입력")
    assert.ok(d.reads.every((k) => k.startsWith("modules/" + sample.id + "/") || k.startsWith("logs/")))
  })
}
test("구판 거절, 사전 우선, 출력 실패도 한 번만 시도하고 정리", async () => {
  const d = device()
  d.install()
  const input = { schema: 2, op: "run", id: sample.id, input: {} }
  let count = 0,
    end = 0
  const args = { shortcutParameter: input, queryParameters: { cutz: "missing" } }
  Object.assign(globalThis, {
    args,
    Script: {
      setShortcutOutput(value: { ok: boolean }) {
        count++
        assert.ok(value.ok)
        throw Error("output")
      },
      complete() {
        end++
      },
    },
  })
  try {
    await assert.rejects(
      start(() => d.p),
      /output/,
    )
    assert.equal(count, 1)
    assert.equal(end, 1)
    assert.equal(history(d.p).length, 1)
  } finally {
    Reflect.deleteProperty(globalThis, "args")
    Reflect.deleteProperty(globalThis, "Script")
  }
})
test("설정 변경, 50건 제한, 로그 실패 시 결과 보존", async () => {
  const d = device()
  d.install()
  await editSettings(d.p, sample.id)
  for (let i = 0; i < 51; i++) {
    const r = await runOnce(d.p, sample.id, { text: "secret" })
    assert.ok(r.ok && r.data.limit === 70)
  }
  assert.equal(history(d.p).length, 50)
  assert.ok(!JSON.stringify(history(d.p)).includes("secret"))
  d.files.set("logs/state.lock", bytes("busy"))
  assert.ok((await runOnce(d.p, sample.id, {})).ok)
})
test("훅 예외와 비정상 JSON은 원문 없이 한 번만 실패", async () => {
  for (const statement of [
    'throw Error("private")',
    "return []",
    "return {v:NaN}",
    "return {v:undefined}",
    "const a={};a.loop=a;return a",
  ]) {
    const d = device()
    let calls = 0
    d.globals.hit = () => calls++
    d.install(
      fixture(
        sample,
        1,
        `module.exports={validate:v=>({ok:true,value:v}),run:()=>{hit();${statement}},interactive:async()=>({kind:"done"})}`,
      ),
    )
    const result = await runOnce(d.p, sample.id, {})
    assert.deepEqual(result, {
      ok: false,
      id: sample.id,
      error: { code: "RUN_FAILED", message: messages.RUN_FAILED },
    })
    assert.equal(calls, 1)
  }
})
test("버튼 연속 제출·지난 응답·세션 종료 후 제출은 거절", async () => {
  const d = device()
  let count = 0
  const calls: string[] = []
  let repeat!: () => Promise<void>
  d.globals.hit = () => count++
  d.globals.submit = async (ctx: any) => {
    const submit = async (n: number) => {
      const r = await ctx.execute({}, { kind: n === 1 ? "submit" : "retry", sequence: n })
      calls.push(r.ok ? "OK" : r.error.code)
    }
    await Promise.all([submit(1), submit(1)])
    await submit(1)
    await submit(2)
    repeat = () => submit(3)
  }
  d.install(
    fixture(
      sample,
      1,
      `module.exports={validate:v=>({ok:true,value:v}),run:()=>{hit();return {}},
    interactive:async ctx=>{await submit(ctx);return {kind:"done"}}}`,
    ),
  )
  await openInteractive(d.p, sample.id)
  await repeat()
  assert.equal(count, 2)
  assert.equal(calls.filter((c) => c === "BUSY").length, 3)
})
test("Manager 교체 중 오래된 메뉴의 변경 승인 무효화", async () => {
  const d = device()
  let old!: Admin
  d.globals.remember = (a: Admin) => {
    old = a
  }
  d.install(fixture(MANAGER, 1, 'module.exports={main:async a=>{remember(a);return {kind:"done"}}}'))
  await openManager(d.p)
  d.install(fixture(MANAGER, 2))
  assert.throws(() => old.change(() => assert.fail()), { code: "BUSY" })
  restore(d.p, MANAGER, d.state(MANAGER))
  assert.throws(() => old.change(() => assert.fail()), { code: "BUSY" })
})
test("제한된 저장소·비밀값·통신 대상과 복원 전 쓰기 차단", async () => {
  const d = device()
  const app = fixture(sample, 1, undefined, {
    permissions: ["store", "secret:key", "network"],
    networkHosts: ["example.org"],
  })
  const old = d.install(app)
  d.p.fetchJson = async () => ({ ok: true })
  const ctx = runContext(d.p, app.candidate.descriptor.manifest, old, {})
  await ctx.store!.write("abc", { x: 1 })
  await assert.rejects(ctx.store!.read("../etc"), { code: "PERMISSION_DENIED" })
  assert.throws(() => ctx.secrets!.get("different"), { code: "PERMISSION_DENIED" })
  for (const url of ["http://example.org", "https://example.org.evil", "https://example.org@evil"]) {
    await assert.rejects(ctx.network!.get(url), { code: "PERMISSION_DENIED" })
  }
  assert.deepEqual(await ctx.network!.get("https://example.org/"), { ok: true })
  const next = d.install(fixture(sample, 2))
  restore(d.p, sample, next)
  assert.equal(old.current?.installId, d.state().current?.installId)
  await assert.rejects(ctx.store!.write("abc", 0), { code: "BUSY" })
})
test("사전 검증 거절과 서비스 누락은 run 호출 0회", async () => {
  const d = device()
  let count = 0
  d.globals.hit = () => count++
  const program =
    'module.exports={validate:v=>v.ok?{ok:true,value:v}:{ok:false},run:()=>{hit();return {}},interactive:async()=>({kind:"done"})}'
  d.install(fixture(sample, 1, program, { permissions: ["network"], networkHosts: ["example.org"] }))
  assert.deepEqual(await runOnce(d.p, sample.id, {}), {
    ok: false,
    id: sample.id,
    error: { code: "INVALID_INPUT", message: messages.INVALID_INPUT },
  })
  const denied = await runOnce(d.p, sample.id, { ok: true })
  assert.ok(!denied.ok && denied.error.code === "PERMISSION_DENIED")
  assert.equal(count, 0)
})
test("설정 편집 취소는 기존 설정·세대 유지", async () => {
  const d = device()
  d.install(fixture(sample, 1, definitions.simple.replace('kind:"save"', 'kind:"cancelled"')))
  const before = d.snapshot("modules/")
  await editSettings(d.p, sample.id)
  assert.deepEqual(d.snapshot("modules/"), before)
})
test("승인 화면을 연 Manager가 다운로드 도중 바뀌면 설치 변경 0건", async () => {
  const d = device()
  let admin!: Admin
  d.globals.capture = (value: Admin) => {
    admin = value
  }
  d.install(fixture(MANAGER, 1, 'module.exports={main:async a=>{capture(a);return {kind:"done"}}}'))
  d.install()
  await openManager(d.p)
  const unchanged = d.snapshot("modules/")
  const { candidate, code } = fixture(sample, 2)
  const { transaction } = await import("../src/packages/state.ts")
  const { remember } = await import("../src/packages/activate.ts")
  const { install } = await import("../src/packages/installer.ts")
  transaction(d.p, sample, () => remember(d.p, sample, candidate))
  d.p.repository = "example/cutz"
  const previous = globalThis.Request
  Object.assign(globalThis, {
    Request: class {
      response = { statusCode: 200 }
      async load() {
        assert.ok(!d.files.has("manager/state.lock"))
        assert.ok(!d.files.has("modules/test-value/state.lock"))
        d.install(fixture(MANAGER, 2))
        return { getBytes: () => code }
      }
    },
  })
  try {
    await assert.rejects(install(d.p, sample, d.state(), candidate, admin.change), { code: "BUSY" })
    assert.deepEqual(d.snapshot("modules/"), unchanged)
  } finally {
    Object.assign(globalThis, { Request: previous })
  }
})
