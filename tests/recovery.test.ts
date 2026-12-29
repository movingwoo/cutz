import { test } from "node:test"
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { device, fixtures, textID, bytes, valueRequest, valueID, request, text } from "./support.ts"
import { checkCompatibility, install, restore } from "../src/core/installation.ts"
import { refresh } from "../src/core/catalog.ts"
import { filePath } from "../src/core/registry.ts"
import { locked, LOCK } from "../src/core/io.ts"
import { runModule } from "../src/manager/runner.ts"
import { currentState, prune, transaction } from "../src/core/state.ts"
import { history } from "../src/manager/logs.ts"

const sample = await fixtures()
const damaged = bytes("unreadable")

test("Manager 설치 오류는 실패한 단계만 표시하고, 재시도 전에는 실행할 수 없다", async () => {
  for (const step of ["배포 파일 검증", "실행 파일 이동", "importModule()", "module.exports.main", "설치 상태 저장"]) {
    const d = device(sample)
    const { move, importVerified } = d.store
    const fail = () => {
      throw new SyntaxError("/private/CutzDev/개인정보")
    }
    if (step === "배포 파일 검증") d.feed.damaged = true
    if (step === "importModule()") d.store.importVerified = fail
    if (step === "module.exports.main") d.store.importVerified = () => ({})
    d.store.move = (from, to) => {
      if (step === "실행 파일 이동" && to.endsWith("/manager.js")) fail()
      if (step === "설치 상태 저장" && to === "state.json" && d.files.has(to)) fail()
      move(from, to)
    }
    await d.manage()
    assert.match(d.dialogs[0], /Cutz 시작하기/)
    const message = d.dialogs.at(-1)!
    assert.ok(message.includes(step), message)
    assert.doesNotMatch(message, /private|개인정보/)
    assert.equal(d.state().manager, null)
    assert.equal(d.store.read(LOCK), undefined)
    await d.code(request, "SETUP_REQUIRED")
    d.feed.damaged = false
    d.store.move = move
    d.store.importVerified = importVerified
    await d.manage()
    assert.equal(d.state().manager?.current.version, sample.first.manager.version)
  }
})

test("직전 버전 없는 Manager와 모듈을 같은 버전의 새 경로로 재설치한다", async () => {
  const d = device(sample)
  d.numbers.push(90)
  await d.manage(1, 2)
  const state = d.state()
  const mgr = state.manager!.current
  const mod = state.modules[valueID].current
  d.store.write(filePath(mgr), damaged)
  await d.code(valueRequest(85), "VERIFY_FAILED")
  await d.manage(0)
  assert.notEqual(d.state().manager!.current.installId, mgr.installId)
  assert.equal(d.state().manager!.previous, undefined)
  d.store.remove(filePath(mod, valueID))
  await d.code(valueRequest(85), "VERIFY_FAILED")
  await d.manage(0, 0, 2, 0)
  const repaired = d.state().modules[valueID]
  assert.notEqual(repaired.current.installId, mod.installId)
  assert.equal(repaired.current.settingsId, mod.settingsId)
  assert.equal(repaired.previous, undefined)
  const out = await d.run(valueRequest(85))
  assert.ok(out.ok && out.data.notify === false)
  prune(d.p)
  assert.equal(d.store.read(filePath(mgr)), undefined)
})

test("실행 파일을 옮긴 후 상태 전환이 중단되면 기존 설치본을 실행한다", async () => {
  const d = device(sample)
  await d.manage(1, 1)
  d.feed.data = sample.second
  const registry = await refresh(d.p)
  const before = d.state()
  const move = d.store.move
  d.store.move = (a, b) => {
    if (b === "state.json") throw Error("interrupted")
    move(a, b)
  }
  await assert.rejects(install(d.p, { generation: before.generation, registry, id: textID }), (err) => {
    assert.ok(err instanceof Error && err.cause instanceof Error)
    assert.match(err.cause.message, /interrupted/)
    assert.match(err.message, /설치 상태 저장 실패/)
    return true
  })
  d.store.move = move
  assert.deepEqual(d.state(), before)
  const output = await d.run()
  assert.ok(output.ok && output.version === "0.1.1")
  await install(d.p, { generation: before.generation, registry, id: textID })
  const next = await d.run()
  assert.ok(next.ok && next.version === "0.1.2")
})

for (const stop of ["state.json", "state.previous.json", "files"]) {
  test("삭제 중단 후 사본과 비밀 값을 정리한다 · " + stop, async () => {
    const d = device(sample)
    await d.manage(1, 1, 1, 1)
    d.p.apiKey(valueID).set("forget")
    d.p.apiKey(textID).set("keep")
    const before = d.state()
    const { move, remove } = d.store
    d.store.move = (a, b) => {
      if (b === stop) throw Error("interrupted")
      move(a, b)
    }
    d.store.remove = (path) => {
      if (stop === "files" && path === "modules/" + valueID) throw Error("interrupted")
      remove(path)
    }
    assert.throws(() => transaction(d.p, (tx) => tx.remove(valueID, true, true)), /interrupted/)
    d.store.move = move
    d.store.remove = remove
    assert.ok(d.store.read("delete.pending.json"))
    await d.code(valueRequest(80), "NOT_INSTALLED")
    assert.ok((await d.run()).ok)
    await d.manage()
    assert.equal(d.state().generation, before.generation + 1)
    assert.equal(d.store.read("delete.pending.json"), undefined)
    assert.equal(d.p.apiKey(valueID).get(), undefined)
    assert.equal(d.p.apiKey(textID).get(), "keep")
    assert.equal(d.store.list("settings/" + valueID).length, 0)
    d.store.write("state.json", damaged)
    await d.code(valueRequest(80), "NOT_INSTALLED")
    assert.ok((await d.run()).ok)
  })
}

test("한 사본으로 복구 시 가장 높은 서명 번호를 지키고 두 사본 손상 시 명시적으로 복구한다", async () => {
  const d = device(sample)
  await d.manage(1, 1)
  d.feed.data = sample.second
  await refresh(d.p)
  d.store.write("state.json", damaged)
  assert.equal(currentState(d.p).latestVerified?.revision, 2)
  d.feed.data = sample.first
  await assert.rejects(refresh(d.p))
  assert.ok((await d.run()).ok)
  d.store.write("state.previous.json", damaged)
  await d.code(request, "VERIFY_FAILED")
  d.confirmations.push(false)
  await d.manage()
  await d.code(request, "VERIFY_FAILED")
  await d.manage()
  assert.equal(d.state().latestVerified?.revision, 2)
  assert.ok(d.store.list("recovery").length)
  await d.code(request, "SETUP_REQUIRED")
  d.feed.data = sample.second
  await d.manage()
  assert.equal(d.state().manager?.current.version, "0.1.2")
})

test("잠금은 시간으로 해제되지 않으며 복구 시 소유자를 대조한다", async () => {
  const d = device(sample)
  await d.manage(1, 1)
  locked(d.p, () => {
    const original = d.store.read(LOCK)!
    assert.throws(() => locked(d.p, () => {}), { code: "BUSY" })
    assert.deepEqual(d.store.read(LOCK), original)
  })
  const stale = bytes(JSON.stringify({ operationId: randomUUID(), time: "2000-01-01T00:00:00.000Z" }))
  d.store.write(LOCK, stale)
  await d.code(request, "BUSY")
  d.confirmations.push(false)
  await d.manage()
  assert.deepEqual(d.store.read(LOCK), stale)
  const confirm = d.p.ui.confirm
  d.p.ui.confirm = async () => {
    d.store.write(LOCK, bytes("other"))
    return true
  }
  await d.manage()
  assert.equal(text(d.store.read(LOCK)!), "other")
  d.p.ui.confirm = confirm
  await d.manage()
  assert.equal(d.store.read(LOCK), undefined)
  assert.ok((await d.run()).ok)
})

test("업데이트 승인 후 다른 변경이 있으면 기존 승인을 거부한다", async () => {
  const d = device(sample)
  await d.manage(1, 1)
  d.feed.data = sample.second
  const registry = await refresh(d.p)
  const generation = d.state().generation
  const services = d.services()
  await install(d.p, { registry, generation })
  await assert.rejects(install(d.p, { registry, generation, id: textID }), { code: "BUSY" })
  const result = await runModule(
    { kind: "run", source: "dictionary", id: textID, input: request.input },
    services
  )
  assert.ok(!result.ok && result.error.code === "BUSY")
  assert.equal(d.state().modules[textID].current.version, "0.1.1")
})

test("이미 불러온 모듈의 실행 중 갱신해도 이전 버전은 정확히 한 번 끝난다", async () => {
  const d = device(sample)
  await d.manage(1, 1)
  d.feed.data = sample.second
  const registry = await refresh(d.p)
  const original = d.store.importVerified
  let finish!: () => void
  const hold = new Promise<void>((resolve) => {
    finish = resolve
  })
  let calls = 0
  d.store.importVerified = () => ({
    run: async () => {
      calls++
      await hold
      return { text: "finished" }
    },
  })
  const result = d.local()
  assert.equal(d.store.read(LOCK), undefined)
  d.store.importVerified = original
  await install(d.p, { registry, id: textID, generation: d.state().generation })
  finish()
  const done = await result
  assert.ok(done.ok && done.version === "0.1.1" && done.data.text === "finished")
  assert.equal(history(d.p)[0].version, "0.1.1")
  assert.equal(calls, 1)
})

test("두 API를 지원하는 Manager를 거쳐 API 2로 변경하고 호환되지 않는 복원을 막는다", async () => {
  const d = device(sample)
  await d.manage(1, 1)
  const before = d.state()
  const v2only = { ...sample.second.manager, moduleApis: [2] }
  assert.throws(() => checkCompatibility(d.p, before, v2only), { code: "INCOMPATIBLE" })
  d.feed.data = structuredClone(sample.second)
  d.feed.data.manager.moduleApis = [1, 2]
  d.feed.data.modules[0].api = 2
  const registry = await refresh(d.p)
  await assert.rejects(install(d.p, { registry, id: textID, generation: d.state().generation }), {
    code: "INCOMPATIBLE",
  })
  await install(d.p, { registry, generation: d.state().generation })
  assert.ok((await d.run()).ok)
  await install(d.p, { registry, id: textID, generation: d.state().generation })
  assert.ok((await d.run()).ok)
  checkCompatibility(d.p, d.state(), v2only)
  const state = d.state()
  assert.throws(() => restore(d.p, state.generation), { code: "INCOMPATIBLE" })
  assert.deepEqual(d.state(), state)
})

test("손상된 삭제 기록은 실행을 차단하며 사용자 승인 후에만 보관하고 초기화한다", async () => {
  const d = device(sample)
  await d.manage(1, 1)
  d.store.write("delete.pending.json", damaged)
  await d.code(request, "VERIFY_FAILED")
  d.confirmations.push(false)
  await d.manage()
  assert.deepEqual(d.store.read("delete.pending.json"), damaged)
  await d.manage()
  const [backup] = d.store.list("recovery")
  assert.deepEqual(d.store.read("recovery/" + backup + "/delete.pending.json"), damaged)
  await d.code(request, "SETUP_REQUIRED")
  await d.manage()
  await d.code(request, "NOT_INSTALLED")
})

test("승인한 목록과 다른 다운로드 경로를 배포처로 보내지 않는다", async () => {
  const d = device(sample)
  await d.manage()
  d.calls.length = 0
  const registry = structuredClone(sample.first)
  registry.tag = "v0.1.999"
  await assert.rejects(install(d.p, { registry, id: textID, generation: d.state().generation }), {
    code: "VERIFY_FAILED",
  })
  assert.deepEqual(d.calls, [])
})

test("설정이 다른 두 모듈 버전의 설정을 복원한다", async () => {
  const d = device(sample)
  d.numbers.push(75)
  await d.manage(1, 2)
  const key = d.state().modules[valueID].current.settingsId
  d.feed.data = sample.second
  d.numbers.push(90)
  await d.manage(2, 1)
  const high = await d.run(valueRequest(80))
  assert.ok(high.ok && high.data.notify === false)
  restore(d.p, d.state().generation, valueID)
  assert.equal(d.state().modules[valueID].current.settingsId, key)
  const low = await d.run(valueRequest(80))
  assert.ok(low.ok && low.data.notify === true)
})
