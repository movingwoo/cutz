import { test } from "node:test"
import assert from "node:assert/strict"
import { bytes, device, fixture } from "./support.ts"
import { other, sample } from "./fixtures/modules.ts"
import { settingsMenu } from "../src/manager/ui/actions.ts"
import { fallback } from "../src/manager/ui/basic.ts"
import { Library } from "../src/manager/ui/library.ts"
import type { Admin } from "../src/contracts/manager.ts"
import { main } from "../src/manager/index.ts"
import { MANAGER } from "../src/contracts/package.ts"
import { remember } from "../src/packages/activate.ts"
import { putJson } from "../src/packages/io.ts"
import { transaction } from "../src/packages/state.ts"

function actions(admin: Admin) {
  return [
    fallback(new Library(admin, "단축어")),
    fallback(new Library(admin, "업데이트")),
    settingsMenu(admin, () => []),
  ]
}

function model() {
  const d = device()
  const session = d.install(fixture(MANAGER))
  const admin = { platform: d.p, session, change: <T>(work: () => T) => work() } as Admin
  return { d, admin }
}

async function menus(admin: Admin, ...choices: (string | null)[]) {
  const sheets: string[][] = [], messages: string[] = []
  Object.assign(globalThis, {
    Alert: class {
      message = ""
      labels: string[] = []
      addAction(label: string) { this.labels.push(label) }
      addCancelAction() {}
      presentSheet() {
        sheets.push(this.labels)
        const next = choices.shift()
        if (!next) return -1
        assert.ok(this.labels.includes(next), next)
        return this.labels.indexOf(next)
      }
      presentAlert() {
        messages.push(this.message)
        return 0
      }
    },
  })
  try {
    const exit = await main(admin)
    assert.equal(choices.length, 0)
    return { sheets, messages, exit }
  } finally {
    Reflect.deleteProperty(globalThis, "Alert")
  }
}

test("빈 단축어 목록에서도 새로고침, 업데이트와 설정에 접근한다", () => {
  const { admin } = model()
  const menu = actions(admin)
  assert.deepEqual(menu.map((a) => a.label), ["단축어", "업데이트", "설정"])
  assert.equal(menu[0].detail, "목록이 비어 있습니다.")
  assert.deepEqual(menu[0].children!.map((a) => a.label), ["목록 새로고침"])
  assert.equal(menu[1].detail, "최신 업데이트 목록을 불러옵니다.")
  assert.equal(menu[1].children![0].label, "업데이트 확인")
  assert.deepEqual(menu[2].children!.map((a) => a.label), ["설치 상태 점검", "실행 기록", "Manager 복구"])
})

test("미설치, 단축어 설치, Manager 연동을 구별하고 각 단계에 맞는 동작을 표시한다", () => {
  const { d, admin } = model()
  const installed = fixture()
  const title = "나의 Cutz 도구"
  const available = fixture(other, 1, undefined, { name: "Cutz " + title })
  d.install(installed)
  transaction(d.p, other, () => remember(d.p, other, available.candidate))
  const catalog = [installed, available].map(({ t, candidate }) => ({ id: t.id, hash: candidate.hash }))
  putJson(d.p, "catalog/modules.json", catalog)
  const { id, name } = available.candidate.descriptor.manifest
  const shortcut = {
    id,
    name,
    version: "0.1.0",
    sha256: "1".repeat(64),
    iCloudURL: "https://www.icloud.com/shortcuts/" + "1".repeat(32),
  }
  const path = "shortcuts/" + id + ".json"
  const list = actions(admin)[0].children!
  assert.deepEqual(list.map((a) => a.label), ["목록 새로고침", "test-value · 연동", title + " · 미설치"])
  const first = list[1].open!()!
  assert.ok(first.children!.some((a) => a.label === "실행"))
  assert.ok(!first.children!.some((a) => a.label === "업데이트"))
  assert.equal(list[2].open!()!.children![0].label, "단축어 없이 연동")
  for (const receipt of [{ pending: shortcut }, { current: shortcut, found: false }]) {
    putJson(d.p, path, receipt)
    const menu = actions(admin)
    const item = menu[0].children![2].open!()!
    assert.equal(item.label, title + " · 설치")
    assert.deepEqual(item.children!.map((a) => a.label), ["연동하기", "추가 기록 지우기"])
    assert.doesNotMatch(JSON.stringify(menu), /단축어 이름 확인|이름 일치|이름 미확인|추가 확인 완료/)
  }
  d.install(available)
  putJson(d.p, path, { current: shortcut, pending: { ...shortcut, version: "0.2.0" } })
  const linked = actions(admin)[0].children![2].open!()!
  assert.equal(linked.label, title + " · 연동")
  assert.equal(linked.children![0].label, "실행")
  assert.ok(linked.children!.some((a) => a.label === "설치 확인"))
  assert.ok(!linked.children!.some((a) => a.label === "연동하기"))
})

test("목록 캐시가 없어도 실행과 설정 변경을 한 번만 노출하고 손상된 설치본은 복구로 안내한다", async () => {
  const { d, admin } = model()
  d.install()
  const item = actions(admin)[0].children![1].open!()!
  assert.equal(item.children!.filter((c) => c.label === "실행").length, 1)
  assert.deepEqual(await item.children!.find((c) => c.label === "설정 변경")!.run!(), {
    kind: "settings",
    id: sample.id,
  })
  const state = d.install(
    fixture(
      sample,
      2,
      'module.exports={validate:v=>({ok:true,value:v}),run:()=>({}),interactive:async()=>({kind:"done"})}',
    ),
  )
  assert.ok(!actions(admin)[0].children![1].open!()!.children!.some((c) => c.label === "설정 변경"))
  d.files.set("modules/" + sample.id + "/installs/" + state.current!.installId + "/index.js", bytes("broken"))
  d.reads.length = 0
  const summary = actions(admin)[0].children![1]
  assert.ok(!d.reads.some(path => path.endsWith("/index.js")))
  const broken = summary.open!()!
  assert.equal(d.reads.filter(path => path.endsWith("/index.js")).length, 1)
  assert.match(broken.label, /복구 필요/)
  assert.ok(!broken.children!.some((c) => c.label === "실행"))
  assert.ok(broken.children!.some((c) => c.label === "이전 버전 복원"))
  assert.deepEqual(Library.inspect(admin), ["Cutz test-value · 복구 필요"])
})

test("상태 기본 사본 누락과 손상 시 정상 백업으로 목록과 업데이트를 복구한다", () => {
  for (const broken of [false, true]) {
    const { admin, d } = model()
    const state = d.install()
    const candidate = fixture(sample, 2).candidate
    transaction(d.p, sample, () => remember(d.p, sample, candidate))
    putJson(d.p, "catalog/modules.json", [{ id: sample.id, hash: candidate.hash }])
    const root = "modules/" + sample.id + "/"
    if (broken) d.files.set(root + "state.json", bytes("broken"))
    else d.files.delete(root + "state.json")
    assert.equal(new Library(admin, "단축어").items.get(sample.id)?.stage, "연동")
    assert.deepEqual(new Library(admin, "업데이트").updates.map(u => u.id), [sample.id])
    d.files.set(root + "installs/" + state.current!.installId + "/index.js", bytes("broken"))
    assert.equal(new Library(admin, "단축어").items.get(sample.id)?.stage, "복구 필요")
    assert.equal(new Library(admin, "업데이트").updates.length, 0)
  }
})

test("업데이트는 변경 대상만 검증하고 설정의 설치 상태 점검은 모듈마다 한 번씩 검사한다", async () => {
  const { admin, d } = model()
  const a = fixture(sample), b = fixture(other)
  d.install(a)
  d.install(b)
  const next = fixture(sample, 2).candidate
  transaction(d.p, sample, () => remember(d.p, sample, next))
  putJson(d.p, "catalog/modules.json", [next, b.candidate].map(v => ({
    id: v.descriptor.manifest.id, hash: v.hash,
  })))
  const readIds = () => d.reads.filter(path => path.endsWith("/index.js")).map(path => path.split("/")[1])
  d.reads.length = 0
  const library = new Library(admin, "단축어")
  assert.deepEqual(readIds(), [])
  assert.equal(library.reload(other.id).stage, "연동")
  assert.deepEqual(readIds(), [other.id])
  d.reads.length = 0
  const updates = new Library(admin, "업데이트")
  assert.deepEqual(updates.updates.map(u => u.id), [sample.id])
  assert.deepEqual(readIds(), [sample.id])
  d.reads.length = 0
  const { messages } = await menus(admin, "설정", "설치 상태 점검")
  assert.equal(messages[0].split(" · 정상").length - 1, 2)
  assert.deepEqual(readIds().sort(), [sample.id, other.id].sort())
})

test("기본 메뉴에서 WebView 없이 설정을 닫고 설치한 모듈을 실행한다", async () => {
  const { admin, d } = model()
  d.install()
  const { sheets, exit } = await menus(admin, "설정", null, "단축어", "test-value · 연동", "실행")
  assert.deepEqual(exit, { kind: "interactive", id: sample.id })
  assert.deepEqual(sheets[0], ["단축어", "업데이트", "설정"])
  assert.deepEqual(sheets[1], ["설치 상태 점검", "실행 기록", "Manager 복구"])
  assert.deepEqual((await menus(admin)).exit, { kind: "done" })
})

test("기본 메뉴에서 손상된 모듈의 상세 화면을 닫으면 상위 목록도 복구 필요로 바뀐다", async () => {
  const { admin, d } = model()
  const ref = d.install().current!
  d.files.set("modules/" + sample.id + "/installs/" + ref.installId + "/index.js", bytes("broken"))
  const { sheets } = await menus(admin, "단축어", "test-value · 연동", null)
  assert.ok(sheets[1].includes("test-value · 연동"))
  assert.ok(sheets[2].includes("재설치") && !sheets[2].includes("실행"))
  assert.ok(sheets[3].includes("test-value · 복구 필요"))
  assert.ok(!sheets[3].includes("test-value · 연동"))
})

test("첫 메뉴는 카탈로그, 모듈, 단축어 기록을 읽지 않는다", async () => {
  const { admin, d } = model()
  d.install()
  d.reads.length = 0
  Object.assign(globalThis, {
    Alert: class {
      addAction() {}
      addCancelAction() {}
      async presentSheet() { return -1 }
    },
  })
  try {
    assert.deepEqual(await main(admin), { kind: "done" })
    assert.deepEqual(d.reads, [])
  } finally {
    Reflect.deleteProperty(globalThis, "Alert")
  }
})
