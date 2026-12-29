import { test } from "node:test"
import assert from "node:assert/strict"
import { bootstrap } from "../src/bootstrap/index.ts"
import { history } from "../src/manager/logs.ts"
import { digest } from "../src/core/crypto.ts"
import { filePath } from "../src/core/registry.ts"
import { refresh } from "../src/core/catalog.ts"
import { device, fixtures, bytes, request, textID, valueRequest, valueID } from "./support.ts"

const releases = await fixtures()
const old = "v1 하나\n둘"
const updated = "하나\n둘"

test("메뉴를 반복해 이동해도 하위 화면 취소는 관리 화면으로 돌아오며 선택을 기다리는 동안 잠금을 풀어 둔다", async () => {
  const d = device(releases)
  await d.manage(1, 1)
  const before = d.state()
  const choose = d.p.ui.choose
  let visits = 0
  d.p.ui.choose = async (title, message, options) => {
    assert.equal(d.store.read("state.lock"), undefined)
    if (title === "Cutz Manager" && options.includes("내 자동화")) visits++
    return choose(title, message, options)
  }
  const cycle = [0, 0, -1, 1, -1, 2, 3, -1]
  const count = 10
  await d.manage(...Array.from({ length: count }, () => cycle).flat(), -1)
  assert.equal(visits, count * 4 + 1)
  assert.deepEqual(d.state(), before)
  assert.ok(!d.dialogs.some((entry) => entry.includes("작업을 완료하지 못했습니다")))
})

test("빌드한 Manager의 초기 설치, 오프라인 호출, 갱신, 복원, 손상 복구, 삭제", async () => {
  const d = device(releases)
  await d.code(request, "SETUP_REQUIRED")
  assert.equal(d.calls.length, 0)
  await d.manage(1, 1)
  assert.equal(d.state().manager?.current.version, "0.1.1")
  d.feed.offline = true
  d.calls.length = 0
  assert.deepEqual(await d.run(), { ok: true, id: textID, version: "0.1.1", data: { text: old } })
  await d.manage(0, 0, 0)
  assert.ok(d.dialogs.includes("입력 시험 " + old))
  assert.deepEqual(d.calls, [])
  d.feed.offline = false
  d.feed.data = releases.second
  d.feed.badSignatures = 2
  await d.manage(2)
  assert.equal(d.calls.length, 2)
  assert.equal(d.state().latestVerified?.revision, 1)
  d.feed.damaged = true
  await d.manage(2, 0)
  assert.equal(d.state().manager?.current.version, "0.1.1")
  assert.deepEqual(((await d.run()) as any).data.text, old)
  d.feed.damaged = false
  await d.manage(2, 0)
  const managerId = d.state().manager!.current.installId
  assert.equal(d.state().manager?.current.version, "0.1.2")
  assert.match(d.dialogs.at(-1)!, /다음에 Cutz/)
  await d.manage(2, 0)
  assert.equal(((await d.run()) as any).data.text, updated)
  d.feed.data = releases.first
  await assert.rejects(refresh(d.p))
  assert.equal(((await d.run()) as any).data.text, updated)
  await d.manage(0, 0, 1)
  assert.equal(((await d.run()) as any).data.text, old)
  assert.equal(d.state().latestVerified?.revision, 2)
  assert.equal(d.state().manager!.current.installId, managerId)
  d.store.write(filePath(d.state().manager!.current), bytes("damaged"))
  await d.code(request, "VERIFY_FAILED")
  await d.manage(3)
  assert.equal(d.state().manager!.current.version, "0.1.1")
  assert.equal(((await d.run()) as any).data.text, old)
  await d.manage(0, 0, 3, 0, 0)
  await d.code(request, "NOT_INSTALLED")
  assert.deepEqual(d.store.list("modules"), [])
})

test("잘못된 요청은 초기 설치와 메뉴에 진입하지 않는다", async () => {
  const d = device(releases)
  for (const invalid of [
    "",
    [],
    {},
    1,
    "ABC",
    "../file",
    { ...request, schema: "1" },
    { ...request, op: "install" },
    { ...request, extra: 0 },
    { ...request, input: [] },
    { ...request, id: "a--a" },
    { ...request, input: { text: NaN } },
    { ...request, input: undefined },
  ]) {
    await d.code(invalid, "INVALID_INPUT")
  }
  assert.equal(d.calls.length, 0)
  assert.equal(d.files.size, 0)
  assert.equal((await d.run({})).id, undefined)
  assert.equal((await d.run({ ...request, op: "delete" })).id, textID)
  await d.manage(1, 1)
  await d.code(textID, "INVALID_INPUT")
  await d.code({ ...request, input: { text: "  \n " } }, "INVALID_INPUT")
  await d.code("constructor", "NOT_INSTALLED")
  await d.code({ ...request, input: { text: "abc", url: "abc" } }, "INVALID_INPUT")
})

test("설정 시험은 기기별 설정과 79, 80, 81 경계를 따른다", async () => {
  const d = device(releases)
  const other = device(releases)
  await d.manage(1, 2)
  await other.manage(1, 2)
  for (const n of [79, 80, 81]) {
    const output = await d.run(valueRequest(n))
    assert.ok(output.ok)
    assert.equal(output.data.notify, n >= 80)
  }
  for (const n of [-1, 101, Infinity, NaN]) await d.code(valueRequest(n), "INVALID_INPUT")
  await d.code({ ...valueRequest(80), input: { batteryPercent: "80" } }, "INVALID_INPUT")
  d.numbers.push(90)
  await d.manage(0, 0, 1)
  assert.equal(((await d.run(valueRequest(80))) as any).data.notify, false)
  assert.equal(((await other.run(valueRequest(80))) as any).data.notify, true)
  const before = d.state()
  d.confirmations.push(false)
  await d.manage(0, 0, 3, 1, 1)
  assert.deepEqual(d.state(), before)
  await d.manage(0, 0, 3, 0, 0)
  await d.code(valueRequest(90), "NOT_INSTALLED")
  assert.ok(d.state().retainedSettings[valueID])
  await d.manage(1, 2, 0)
  assert.equal(((await d.run(valueRequest(89))) as any).data.notify, false)
})

test("로그에 최근 50개와 오류 코드만 보존하고 메뉴에서 지운다", async () => {
  const d = device(releases)
  await d.manage(1, 1)
  for (let i = 0; i < 51; i++) await d.local({ text: "비밀 입력 " + i })
  const logs = history(d.p)
  assert.equal(logs.length, 50)
  assert.ok(logs.every((log) => log.ok))
  assert.ok(!JSON.stringify(logs).includes("비밀"))
  await d.code(textID, "INVALID_INPUT")
  assert.equal(history(d.p)[0].code, "INVALID_INPUT")
  await d.manage(3, 0, 1, 2, 1)
  assert.deepEqual(history(d.p), [])
})

test("모듈 예외, 비정상 결과와 로그 실패 시 재실행하지 않는다", async () => {
  const d = device(releases)
  await d.manage(1, 1)
  const native = d.store.importVerified
  let calls = 0
  d.store.importVerified = (path, hash) =>
    path.startsWith("modules/")
      ? {
          run() {
            calls++
            throw Error("private text")
          },
        }
      : native(path, hash)
  await d.code(request, "RUN_FAILED")
  assert.equal(calls, 1)
  assert.ok(!JSON.stringify(history(d.p)).includes("private"))
  d.store.importVerified = () => ({ run: async () => ({ text: Infinity }) })
  assert.equal((await d.local()).ok, false)
  d.store.importVerified = () => ({
    run: async () => {
      calls++
      return { text: "ok" }
    },
  })
  const move = d.store.move
  d.store.move = (a, b) => {
    if (b.startsWith("logs/")) throw Error("full")
    move(a, b)
  }
  assert.equal((await d.local()).ok, true)
  assert.equal(calls, 2)
})

test("최초 승인 취소, 모듈 설치 취소, 사전만 받는 실행 경로", async () => {
  const d = device(releases)
  d.confirmations.push(false)
  await d.manage()
  assert.equal(d.state().manager, null)
  d.confirmations.push(true, false)
  await d.manage(1, 1)
  await d.code(request, "NOT_INSTALLED")
  assert.equal(await bootstrap(null, d.p), undefined)
  const data = d.files.get("releases/1/registry.json")!
  assert.equal(digest(data), d.state().latestVerified?.sha256)
})
