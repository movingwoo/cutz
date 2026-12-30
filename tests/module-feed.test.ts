import { test } from "node:test"
import assert from "node:assert/strict"
import { fixture, signed, device, pub } from "./support.ts"
import { sample } from "./fixtures/modules.ts"
import { checkAdvance, verify, sameExecution } from "../src/packages/verify.ts"
import { trust } from "../scripts/pipeline.ts"
import { remember, latest, restore } from "../src/packages/activate.ts"
import { transaction } from "../src/packages/state.ts"
import { changes } from "../src/manager/updater.ts"

const source = trust(pub)
const d = fixture().candidate.descriptor
const shortcut = {
  id: d.manifest.id,
  name: d.manifest.name,
  version: "0.1.0",
  sha256: "1".repeat(64),
  iCloudURL: "https://www.icloud.com/shortcuts/" + "1".repeat(32),
}
const item = { ...d, manifest: { ...d.manifest, version: "0.1.0" }, shortcut }
const old = verify(source, sample, signed(item))
test("단축어만 교체한 설명은 같은 JS를 재설치하지 않는다", () => {
  const updated = {
    ...shortcut,
    version: "0.1.1",
    sha256: "2".repeat(64),
    iCloudURL: shortcut.iCloudURL.replace(/1/g, "2"),
  }
  const next = verify(source, sample, signed({ ...item, revision: 2, shortcut: updated }))
  checkAdvance(old, next)
  assert.ok(sameExecution(item, next.descriptor))
  assert.deepEqual(changes(old, { current: shortcut }, next), { module: false, shortcut: true })
  assert.deepEqual(changes(old, { current: updated }, next), { module: false, shortcut: false })
  assert.deepEqual(changes(old, { current: shortcut, pending: updated }, next), { module: false, shortcut: false })
  const both = verify(
    source,
    sample,
    signed({ ...next.descriptor, manifest: { ...item.manifest, version: "0.1.1" }, sha256: "5".repeat(64) }),
  )
  assert.deepEqual(changes(old, { current: shortcut }, both), { module: true, shortcut: true })
  assert.deepEqual(changes(old, { current: updated }, both), { module: true, shortcut: false })
})
test("같은 버전에서도 발행 번호를 높이면 JS만 갱신한다", () => {
  const next = verify(source, sample, signed({ ...item, revision: 2, sha256: "f".repeat(64) }))
  checkAdvance(old, next)
  assert.deepEqual(changes(old, { current: shortcut }, next), { module: true, shortcut: false })
})
test("모듈 버전만 올리면 기존 단축어를 다시 받지 않는다", () => {
  const next = verify(
    source,
    sample,
    signed({ ...item, revision: 2, manifest: { ...item.manifest, version: "1.0.0" } }),
  )
  checkAdvance(old, next)
  assert.deepEqual(changes(old, { current: shortcut }, next), { module: true, shortcut: false })
})
test("발행 번호 재사용, 버전 하향, 단축어 동일 버전 교체 금지", () => {
  for (const invalid of [
    { ...item, sha256: "f".repeat(64) },
    { ...item, revision: 2, manifest: { ...item.manifest, version: "0.0.9" } },
    { ...item, revision: 2, shortcut: { ...shortcut, sha256: "3".repeat(64) } },
  ]) {
    assert.throws(() => checkAdvance(old, verify(source, sample, signed(invalid))))
  }
})
test("동일 후보 재조회는 쓰지 않으며 롤백 이후에도 하향 발행을 거부한다", () => {
  const d = device(),
    a = fixture(),
    b = fixture(sample, 2)
  d.install(a)
  const state = d.install(b)
  restore(d.p, sample, state)
  const before = d.snapshot("seen/")
  transaction(d.p, sample, () => remember(d.p, sample, b.candidate))
  assert.deepEqual(d.snapshot("seen/"), before)
  assert.throws(() => transaction(d.p, sample, () => remember(d.p, sample, a.candidate)))
  assert.equal(latest(d.p, sample)?.hash, b.candidate.hash)
})
