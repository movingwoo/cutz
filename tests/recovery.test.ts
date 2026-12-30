import { test } from "node:test"
import assert from "node:assert/strict"
import { device, fixture, bytes } from "./support.ts"
import { sample, other } from "./fixtures/modules.ts"
import { MANAGER } from "../src/contracts/package.ts"
import { runOnce } from "../src/host/execute.ts"
import {
  transaction,
  releaseStaleLock,
  prune,
  writeSettings,
  resetBroken,
  fingerprint,
} from "../src/packages/state.ts"
import { installed, installDir, settings } from "../src/packages/verify.ts"
import { latest, restore, remember, activate, stage } from "../src/packages/activate.ts"
import { pathFor } from "../src/packages/format.ts"

const root = pathFor(sample)
const deleteOptions = { removeData: true, removeSecrets: true, removeSettings: true }
test("설치 상태 점검은 두 상태 사본에서 참조하지 않는 설치본과 설정만 정리한다", () => {
  const d = device()
  const first = d.install().current!
  const original = transaction(d.p, sample, tx => tx.commit({
    current: { ...first, ...writeSettings(d.p, sample, { limit: 42 }) },
  })).current!
  const refs = [original, ...[2, 3, 4].map(revision => d.install(fixture(sample, revision)).current!)]
  const before = d.snapshot("seen/")
  prune(d.p, sample)
  for (const [i, ref] of refs.entries()) {
    assert.equal(d.files.has(installDir(sample, ref) + "index.js"), i > 0)
    assert.equal(d.files.has(root + "settings/" + ref.settingsId + ".json"), i > 0)
  }
  assert.deepEqual(d.snapshot("seen/"), before)
  assert.equal(restore(d.p, sample, d.state()).current?.revision, 3)
})

test("삭제 기록 손상으로 격리한 상태가 가리키는 JS와 설정은 점검 뒤에도 복구할 수 있다", () => {
  const d = device()
  d.install()
  const first = transaction(d.p, sample, tx => tx.commit({
    current: { ...tx.state.current!, ...writeSettings(d.p, sample, { limit: 42 }) },
  })).current!
  const refs = [first, d.install(fixture(sample, 2)).current!, d.install(fixture(sample, 3)).current!]
  d.files.set(root + "delete.pending.json", bytes("broken"))
  resetBroken(d.p, sample, fingerprint(d.p, sample))
  const recovery = d.snapshot(root + "recovery/")
  assert.ok(recovery.length >= 2)
  const active = d.install(fixture(sample, 4)).current!
  prune(d.p, sample)
  for (const ref of refs) {
    assert.equal(installed(d.p, sample, ref).hash, ref.descriptorHash)
    assert.equal(settings(d.p, sample, ref).limit, 42)
  }
  assert.deepEqual(d.snapshot(root + "recovery/"), recovery)
  assert.equal(d.state().current?.installId, active.installId)
})

test("격리한 상태 사본을 읽을 수 없으면 오래된 설치본도 정리하지 않는다", () => {
  const d = device()
  for (const revision of [1, 2, 3, 4]) d.install(fixture(sample, revision))
  d.files.set(root + "recovery/" + d.p.uuid() + "/state.previous.json", bytes("broken"))
  const before = d.snapshot(root)
  assert.throws(() => prune(d.p, sample), { code: "VERIFY_FAILED" })
  assert.deepEqual(d.snapshot(root), before)
})

for (const name of ["descriptor.json", "descriptor.sig", "index.js"]) {
  test("손상 시 import 전 중단 · " + name, async () => {
    const d = device(),
      s = d.install()
    const file = installDir(sample, s.current!) + name
    const body = d.files.get(file)!
    body[0] ^= 1
    const before = d.imports.length
    const r = await runOnce(d.p, sample.id, {})
    assert.ok(!r.ok && r.error.code === "VERIFY_FAILED")
    assert.equal(d.imports.length, before)
  })
}
for (const file of ["descriptor.json", "descriptor.sig", "index.js", "state.previous.json", "state.json"]) {
  test("교체 중단 후 기존 활성본 유지 · " + file, async () => {
    const d = device(),
      s = d.install(),
      move = d.storage.move
    d.storage.move = (a, b) => {
      if (b.startsWith(root) && !b.includes("/staging/") && b.endsWith("/" + file)) throw Error("interrupted")
      move(a, b)
    }
    assert.throws(() => d.install(fixture(sample, 2)), /interrupted/)
    d.storage.move = move
    assert.deepEqual(d.state(), s)
    assert.ok((await runOnce(d.p, sample.id, {})).ok)
    assert.ok(!d.files.has(root + "state.lock"))
  })
}
test("설정과 JS를 동시에 복원한다. 다른 모듈과 Manager, 최고 발행 번호 유지", async () => {
  const d = device()
  d.install(fixture(MANAGER))
  d.install(fixture(other))
  const manager = d.snapshot("manager/"),
    unchanged = d.snapshot(pathFor(other))
  d.install()
  const save = (limit: number) =>
    transaction(d.p, sample, (tx) =>
      tx.commit({ ...tx.state, current: { ...tx.state.current!, ...writeSettings(d.p, sample, { limit }) } }),
    )
  const old = save(33)
  d.install(fixture(sample, 2))
  const newer = save(88)
  const restored = restore(d.p, sample, newer)
  assert.deepEqual(restored.current, old.current)
  assert.deepEqual(settings(d.p, sample, restored.current!), { limit: 33 })
  assert.equal(latest(d.p, sample)?.descriptor.revision, 2)
  prune(d.p, sample)
  assert.deepEqual(d.snapshot("manager/"), manager)
  assert.deepEqual(d.snapshot(pathFor(other)), unchanged)
  assert.ok((await runOnce(d.p, other.id, {})).ok)
})
for (const step of ["state.json", "state.previous.json", "installs", "data", "delete.pending.json"]) {
  test("삭제 중단 후 실행 차단과 정리 재개 · " + step, async () => {
    const d = device(),
      s = d.install()
    const { move, remove } = d.storage
    d.storage.move = (a, b) => {
      if (step !== "delete.pending.json" && b === root + step) throw Error("stop")
      move(a, b)
    }
    d.storage.remove = (a) => {
      if (a === root + step) throw Error("stop")
      remove(a)
    }
    assert.throws(() => transaction(d.p, sample, (tx) => tx.remove(deleteOptions)), /stop/)
    Object.assign(d.storage, { move, remove })
    const r = await runOnce(d.p, sample.id, {})
    assert.ok(!r.ok && r.error.code === "NOT_INSTALLED")
    transaction(d.p, sample, () => {}, true)
    assert.deepEqual(d.state(), { generation: s.generation + 1 })
    assert.ok(!d.files.has(root + "delete.pending.json"))
    assert.deepEqual(d.files.get(root + "state.json"), d.files.get(root + "state.previous.json"))
    assert.ok(!d.storage.list(root + "installs").length)
  })
}
test("두 상태 파일 모두 손상 시 격리하고 승인한 대상만 복구", async () => {
  const d = device(),
    old = d.install()
  d.files.set(root + "state.json", bytes("bad"))
  assert.deepEqual(d.state(), old)
  d.files.set(root + "state.previous.json", bytes("bad"))
  assert.throws(() => d.state(), { code: "VERIFY_FAILED" })
  const stamp = fingerprint(d.p, sample)
  resetBroken(d.p, sample, stamp)
  assert.equal(d.state().current, undefined)
  assert.equal(d.storage.list(root + "recovery").length, 1)
})
test("잠금 선점, 해제 전 토큰 재확인, 다른 모듈은 정상", async () => {
  const d = device()
  d.install()
  d.install(fixture(other))
  const token = bytes("owner")
  d.files.set(root + "state.lock", token)
  assert.throws(() => releaseStaleLock(d.p, root, bytes("old")), { code: "BUSY" })
  const r = await runOnce(d.p, sample.id, {})
  assert.ok(!r.ok && r.error.code === "BUSY")
  assert.ok((await runOnce(d.p, other.id, {})).ok)
  releaseStaleLock(d.p, root, token)
  assert.ok((await runOnce(d.p, sample.id, {})).ok)
})
test("승인 이후 후보나 설치 세대가 바뀌면 활성화 거부", () => {
  const d = device(),
    state = d.install()
  const v = fixture(sample, 2),
    newer = fixture(sample, 3)
  const dir = stage(d.p, sample, v.candidate, v.code)
  transaction(d.p, sample, () => remember(d.p, sample, newer.candidate))
  assert.throws(() => transaction(d.p, sample, (tx) => activate(d.p, sample, tx, state, v.candidate, dir)), {
    code: "BUSY",
  })
  assert.deepEqual(d.state(), state)
})
test("이미 시작한 실행은 교체 후에도 기존 코드를 한 번만 완료", async () => {
  const d = device()
  let calls = 0
  d.globals.swap = () => {
    calls++
    d.install(fixture(sample, 2))
  }
  d.install(
    fixture(
      sample,
      1,
      'module.exports={validate:v=>({ok:true,value:v}),run:()=>{swap();return {text:"before"}},interactive:async()=>({kind:"done"})}',
    ),
  )
  const r = await runOnce(d.p, sample.id, {})
  assert.ok(r.ok && r.data.text === "before")
  assert.equal(calls, 1)
  assert.equal(installed(d.p, sample, d.state().current!).descriptor.revision, 2)
})
test("삭제 기록 확정 전 중단은 설치본 유지", async () => {
  const d = device(),
    s = d.install()
  const move = d.storage.move
  d.storage.move = (a, b) => {
    if (b === root + "delete.pending.json") throw Error("stop")
    move(a, b)
  }
  assert.throws(() => transaction(d.p, sample, (tx) => tx.remove(deleteOptions)), /stop/)
  assert.deepEqual(d.state(), s)
  assert.ok((await runOnce(d.p, sample.id, {})).ok)
})
test("같은 버전 재설치 시 새 경로와 직전 정상본을 유지한다", () => {
  const d = device()
  const a = d.install()
  const second = fixture(sample, 2)
  const b = d.install(second)
  const path = installDir(sample, b.current!) + "index.js"
  d.files.set(path, bytes("damaged"))
  const dir = stage(d.p, sample, second.candidate, second.code)
  const c = transaction(d.p, sample, (tx) => activate(d.p, sample, tx, b, second.candidate, dir, true))
  assert.notEqual(c.current?.installId, b.current?.installId)
  assert.deepEqual(c.previous, a.current)
  assert.ok(installed(d.p, sample, c.current!))
})
test("설정 쓰기 직전 설치 세대가 바뀌면 덮어쓰지 않는다", async () => {
  const d = device()
  d.install()
  const { editSettings } = await import("../src/host/execute.ts")
  await assert.rejects(
    editSettings(d.p, sample.id, (work) => {
      d.install(fixture(sample, 2))
      work()
    }),
    { code: "BUSY" },
  )
  assert.equal(d.state().current?.settingsId, undefined)
})
test("손상된 삭제 기록은 자동 삭제와 실행을 차단한다", async () => {
  const d = device(),
    s = d.install()
  d.files.set(root + "delete.pending.json", bytes("{"))
  assert.throws(() => transaction(d.p, sample, () => {}, true), { code: "VERIFY_FAILED" })
  const r = await runOnce(d.p, sample.id, {})
  assert.ok(!r.ok && r.error.code === "VERIFY_FAILED")
  assert.ok(installed(d.p, sample, s.current!))
})
test("잠금이 해제된 기존 설치본의 훅 불일치는 실행 전에 차단", async () => {
  const d = device()
  d.install()
  d.storage.importVerified = () => ({ run: () => assert.fail() })
  const r = await runOnce(d.p, sample.id, {})
  assert.ok(!r.ok && r.error.code === "VERIFY_FAILED")
})
