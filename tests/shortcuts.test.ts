import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { test } from "node:test"
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { runInNewContext } from "node:vm"
import { writeTestDev } from "./fixtures/modules.ts"
import { moduleWorkflow, signedFiles, signedModuleFile, workflow } from "../scripts/shortcuts.ts"
import { compileModule } from "../scripts/pipeline.ts"
import { refresh } from "../src/core/catalog.ts"
import { prune } from "../src/core/state.ts"
import { validateRegistry } from "../src/core/validation.ts"
import { perform } from "../src/manager/ui/dashboard.ts"
import { basicCommand } from "../src/platform/basic.ts"
import type { Registry, Shortcuts } from "../src/core/contracts.ts"
import { device, fixtures, key, textID, valueID } from "./support.ts"

const sample = await fixtures()
const files = await signedFiles(true)
const launcher = "cutz-manager"
const helper = "cutz-inventory"

test("새 모듈의 표시 이름과 안내에는 Cutz 접두사를 한 번만 붙이고 ID는 그대로 둔다", async t => {
  const cwd = await mkdtemp(join(tmpdir(), "cutz-create-"))
  t.after(() => rm(cwd, { recursive: true, force: true }))
  const root = join(cwd, "src/automations")
  await mkdir(root, { recursive: true })
  execFileSync(process.execPath, [resolve("scripts/create.ts"), textID], { cwd })
  const dir = join(root, textID)
  const manifest = JSON.parse(await readFile(join(dir, "manifest.json"), "utf8"))
  assert.equal(manifest.id, textID)
  assert.equal(manifest.name, "Cutz " + textID)
  assert.ok((await readFile(join(dir, "README.md"), "utf8")).startsWith("# " + manifest.name + "\n"))
  assert.equal(moduleWorkflow(manifest, true).WFWorkflowName, manifest.name)
  for (const name of ["입력 시험", "Cutz ", "Cutz  입력 시험", "Cutz Cutz", "Cutz Cutz 입력 시험"])
    assert.throws(() => moduleWorkflow({ id: textID, name }, true), /Cutz/)
})

test("모듈별 Apple 서명본은 ID와 이름이 고정되고 가져오기 질문 없이 해당 환경의 스크립트만 연다", async () => {
  const urls = new Set<string>()
  for (const id of ["magic-conch", "roll-dice"]) {
    const { item, code } = await compileModule(id, { development: true })
    assert.match(item.name, /^Cutz /)
    assert.ok(item.iCloudURL && !urls.has(item.iCloudURL))
    urls.add(item.iCloudURL)
    assert.doesNotMatch(Buffer.from(code).toString(), /icloud\.com\/shortcuts/)
    assert.equal((await signedModuleFile(item, true)).subarray(0, 4).toString(), "AEA1")
    await assert.rejects(signedModuleFile({ ...item, name: item.name + " 변경" }, true), /서명 파일/)
    for (const dev of [true, false]) {
      const file = moduleWorkflow(item, dev)
      assert.equal(file.WFWorkflowName, item.name)
      assert.deepEqual(file.WFWorkflowImportQuestions, [])
      const actions = JSON.parse(JSON.stringify(file.WFWorkflowActions))
      assert.deepEqual(actions.map((a: { WFWorkflowActionIdentifier: string }) => a.WFWorkflowActionIdentifier),
        ["is.workflow.actions.gettext", "is.workflow.actions.text.match", "is.workflow.actions.openurl"])
      assert.equal(actions[0].WFWorkflowActionParameters.WFTextActionText, id)
      assert.equal(actions[2].WFWorkflowActionParameters.WFInput.Value.string,
        "scriptable:///run/" + (dev ? "Cutz%20Core" : "Cutz") + "?cutz=\uFFFC")
    }
  }
  assert.throws(() => moduleWorkflow({ id: "../manager", name: "Cutz 검사" }, true))
  assert.throws(() => moduleWorkflow({ id: "test", name: "Cutz ../검사" }, true))
})

function attach(d: ReturnType<typeof device>, registry: Registry, version: string) {
  registry.shortcuts = files.map(({ def, data, sha256 }) => {
    const { id, kind, name, description } = def
    const asset = `${id}-${version}.shortcut`
    d.assets.set(registry.tag + "/" + asset, new Uint8Array(data))
    return { id, name, description, kind, version, sha256, asset, bytes: data.length, changes: description }
  })
}

async function setup(cloud?: string, moduleLink?: string, templateLink?: string) {
  const d = device(sample)
  attach(d, d.feed.data, "0.0.1")
  if (cloud) d.feed.data.shortcuts!.find((s) => s.id === launcher)!.iCloudURL = cloud
  if (moduleLink) d.feed.data.modules.find((m) => m.id === textID)!.iCloudURL = moduleLink
  if (templateLink) d.feed.data.shortcuts!.find((s) => s.kind === "template")!.iCloudURL = templateLink
  await d.manage()
  const saved: string[] = []
  const ids: string[] = []
  const opened: string[] = []
  const names: string[] = []
  const native: Shortcuts = {
    async present() {
      throw Error("unexpected web view")
    },
    open(url) {
      opened.push(url)
    },
    async save(name, data) {
      const original =
        files.find((f) => f.def.name + ".shortcut" === name) ?? files.find((f) => f.def.kind === "template")!
      assert.ok(original.data.equals(Buffer.from(data)))
      saved.push(name)
      return true
    },
    copyModuleID(id) {
      ids.push(id)
    },
    async inventory(name, candidates) {
      assert.equal(name, "Cutz 목록 확인")
      assert.ok(candidates.includes("입력 시험") && !candidates.includes("Cutz 모듈"))
      return names
    },
  }
  const p = { ...d.services(), shortcuts: native }
  const act = (action: string, id = launcher, generation = d.state().generation) =>
    perform(p, generation, { action, id })
  const status = (id = launcher) => d.state().shortcuts?.[id]
  return { d, p, native, saved, ids, opened, names, act, status }
}

test("Apple 서명본 두 종류의 원본, 해시, 개발용 및 배포용 호출 대상", async () => {
  for (const dev of [true, false]) {
    const signed = await signedFiles(dev)
    assert.equal(signed.length, 3)
    for (const { def } of signed) {
      const actions = workflow(def, dev).WFWorkflowActions
      const json = JSON.stringify(actions)
      const url = "scriptable:///run/" + (dev ? "Cutz%20Core" : "Cutz")
      assert.doesNotMatch(json, /test-text|test-value|입력 시험|설정 시험/)
      if (def.kind === "template") {
        assert.doesNotMatch(json, /RunScriptInlineIntent|manager\.json|https?:/)
        const questions = workflow(def, dev).WFWorkflowImportQuestions
        assert.equal(questions.length, 1)
        assert.equal(JSON.parse(JSON.stringify(questions))[0].ActionIndex, 0)
        assert.equal(JSON.parse(json)[0].WFWorkflowActionIdentifier, "is.workflow.actions.gettext")
        assert.ok(json.includes(url + "?cutz="))
      } else if (def.kind === "launcher") {
        assert.equal(actions.length, dev ? 2 : 1)
        const steps = JSON.parse(json)
        assert.equal(steps.at(-1).WFWorkflowActionIdentifier, "is.workflow.actions.openurl")
        assert.equal(steps.at(-1).WFWorkflowActionParameters.WFInput, url)
        if (dev) {
          assert.equal(steps[0].WFWorkflowActionIdentifier, "dk.simonbs.Scriptable.RunScriptInlineIntent")
          assert.match(steps[0].WFWorkflowActionParameters.script.Value.string, /install\/manager\.json/)
          assert.doesNotMatch(json, /PRIVATE KEY/)
        }
      } else {
        assert.doesNotMatch(json, /scriptable|openurl|https?:/i)
        if (def.kind === "helper") {
          assert.match(json, /getmyworkflows/)
          assert.match(json, /ExtensionInput/)
        }
      }
    }
  }
})

test("관리용 실행기는 JS 모듈 설치 없이 받고 직접 확인해야 등록된다. 추가 상태 초기화는 앱을 열지 않는다", async () => {
  const { act, status, d, saved, opened } = await setup()
  await act("get")
  assert.deepEqual(saved, ["Cutz Manager.shortcut"])
  assert.equal(Object.keys(d.state().modules).length, 0)
  assert.equal(status()?.pending?.version, "0.0.1")
  assert.equal(status()?.current, undefined)
  d.confirmations.push(false)
  await act("confirm")
  assert.equal(status()?.current, undefined)
  await act("confirm")
  assert.equal(status()?.current?.version, "0.0.1")
  assert.equal(status()?.pending, undefined)
  await assert.rejects(act("edit"), { code: "INVALID_INPUT" })
  await assert.rejects(act("run"), { code: "VERIFY_FAILED" })
  await act("forget")
  assert.deepEqual(opened, [])
  assert.equal(status(), undefined)
})

test("공통 서명본을 다른 이름으로 각각 저장하고 추가 확인 후에만 모듈을 연결한다", async () => {
  const { act, status, d, saved, ids } = await setup()
  d.confirmations.push(false)
  await act("get", textID)
  assert.ok(!d.state().modules[textID])
  assert.equal(status(textID), undefined)
  assert.deepEqual(saved, [])
  assert.deepEqual(ids, [])
  await act("get", textID)
  await act("get", valueID)
  assert.deepEqual(ids, [textID, valueID])
  assert.deepEqual(saved, ["입력 시험.shortcut", "설정 시험.shortcut"])
  await assert.rejects(act("module", textID), { code: "NOT_INSTALLED" })
  d.confirmations.push(false)
  await act("confirm", textID)
  assert.ok(!d.state().modules[textID])
  await assert.rejects(act("copyID", textID), { code: "INVALID_INPUT" })
  assert.deepEqual(ids, [textID, valueID])
  await act("confirm", textID)
  assert.ok(d.state().modules[textID])
  assert.ok(status(valueID)?.pending && !status(valueID)?.current)
  await act("forget", textID)
  assert.ok((await d.run()).ok)
  d.confirmations.push(true, false)
  await act("confirm", valueID)
  assert.equal(status(valueID)?.current?.version, "0.0.1")
  assert.ok(!d.state().modules[valueID])
  await act("module", valueID)
  assert.ok(d.state().modules[valueID])
  d.choices.push(0, 0)
  await act("remove", valueID)
  assert.ok(!d.state().modules[valueID])
  assert.ok(status(valueID)?.current)
})

test("모듈별 링크는 ID나 파일을 건네지 않고 추가 확인과 설치 승인을 기다린다", async () => {
  const link = "https://www.icloud.com/shortcuts/" + "1".repeat(32)
  const { d, act, ids, saved, opened, status, native } = await setup(undefined, link)
  const before = d.dialogs.length
  const calls = d.calls.length
  await act("get", textID)
  assert.deepEqual(opened, [link])
  assert.deepEqual(saved, [])
  assert.deepEqual(ids, [])
  assert.equal(d.dialogs.length, before)
  assert.equal(d.calls.length, calls)
  assert.ok(status(textID)?.pending && !status(textID)?.current)
  await assert.rejects(act("copyID", textID), { code: "INVALID_INPUT" })
  await assert.rejects(act("module", textID), { code: "NOT_INSTALLED" })
  d.confirmations.push(false)
  await act("confirm", textID)
  assert.ok(status(textID)?.pending && !d.state().modules[textID])
  d.confirmations.push(true, false)
  await act("confirm", textID)
  assert.ok(status(textID)?.current && !d.state().modules[textID])
  assert.doesNotMatch(d.dialogs.slice(before).join(" "), /ID를|붙여넣|가져오기 질문/)
  await act("module", textID)
  assert.doesNotMatch(d.dialogs.at(-1)!, /단축어 추가 화면 열기/)
  assert.deepEqual(opened, [link])
  assert.ok(status(textID)?.current && !status(textID)?.pending)
  assert.ok((await d.run()).ok)
  await act("get", valueID)
  assert.deepEqual(ids, [valueID])
  assert.deepEqual(saved, ["설정 시험.shortcut"])
  await act("forget", textID)
  native.open = () => { throw Error("열기 실패") }
  await assert.rejects(act("get", textID), /열기 실패/)
  assert.equal(status(textID), undefined)
})

test("개별 링크가 공통 iCloud 실행기보다 우선하고 공통 링크에는 ID를 복사한다", async () => {
  const prefix = "https://www.icloud.com/shortcuts/"
  const perModule = prefix + "a".repeat(32)
  const common = prefix + "b".repeat(32)
  const { d, act, ids, saved, opened } = await setup(undefined, perModule, common)
  await act("get", textID)
  await act("get", valueID)
  assert.deepEqual(opened, [perModule, common])
  assert.deepEqual(saved, [])
  assert.deepEqual(ids, [valueID])
  for (const invalid of [perModule + "?next=x", perModule + "#a", "scriptable:///run/Cutz", common.replace(".com/", ".com.example/"), null]) {
    const bad = structuredClone(d.feed.data)
    Object.assign(bad.modules.find((m) => m.id === textID)!, { iCloudURL: invalid })
    assert.throws(() => validateRegistry(bad))
  }
})

test("손상, 파일 저장 취소, 지난 화면의 요청은 추가 기록을 남기지 않는다", async () => {
  const { act, status, d, native, saved } = await setup()
  const old = d.state().generation
  d.feed.damaged = true
  await assert.rejects(act("get"), { code: "VERIFY_FAILED" })
  assert.deepEqual(saved, [])
  d.feed.damaged = false
  native.save = async () => false
  await act("get")
  assert.equal(status(), undefined)
  native.save = async () => {
    await act("confirm", helper)
    return true
  }
  await assert.rejects(act("get"), { code: "BUSY" })
  await assert.rejects(act("confirm", launcher, old), { code: "BUSY" })
  assert.equal(status(), undefined)
  await assert.rejects(act("get", "../file"), { code: "INVALID_INPUT" })
  await assert.rejects(act("run", helper), { code: "VERIFY_FAILED" })
})

test("기기 이름 대조는 파일 확인과 독립적이며 다른 이름을 저장하지 않는다", async () => {
  const { act, status, d, names } = await setup()
  await act("confirm", textID)
  const before = d.state()
  names.push("비공개 항목", "Cutz Manager")
  await assert.rejects(act("sync"), { code: "VERIFY_FAILED" })
  assert.deepEqual(before, d.state())
  names.push("Cutz 목록 확인")
  await act("sync")
  assert.equal(status()?.found, true)
  assert.equal(status()?.current, undefined)
  assert.equal(status(textID)?.found, false)
  assert.equal(status(textID)?.current?.version, "0.0.1")
  assert.ok(!JSON.stringify(d.state()).includes("비공개 항목"))
  assert.ok(!JSON.stringify(d.dialogs).includes("비공개 항목"))
})

test("단축어 이름을 찾지 못하거나 추가 기록을 지워도 실행은 오프라인에서 설치된 모듈을 연다", async () => {
  const { act, status, d, names, opened, saved } = await setup()
  await act("confirm", textID)
  names.push("Cutz 목록 확인")
  await act("sync")
  assert.equal(status(textID)?.found, false)
  d.feed.offline = true
  const calls = d.calls.length
  await act("manual", textID)
  assert.equal(d.dialogs.at(-1), "입력 시험 v1 하나\n둘")
  await act("forget", textID)
  assert.equal(status(textID), undefined)
  await act("run", textID)
  assert.equal(d.dialogs.at(-1), "입력 시험 v1 하나\n둘")
  assert.equal(d.calls.length, calls)
  assert.deepEqual(opened, [])
  assert.deepEqual(saved, [])
})

test("업데이트 대기 취소는 확인된 버전을 유지하고 이전 파일을 다시 요청할 수 없다", async () => {
  const { act, status, d, p } = await setup()
  await act("confirm")
  d.feed.data = structuredClone(sample.second)
  attach(d, d.feed.data, "0.0.2")
  await refresh(p)
  await act("get")
  await act("cancelPending")
  assert.equal(status()?.current?.version, "0.0.1")
  assert.equal(status()?.pending, undefined)
  await act("get")
  await act("confirm")
  assert.equal(status()?.current?.version, "0.0.2")
  assert.equal(status()?.previous?.version, "0.0.1")
  prune(p)
  await assert.rejects(act("previous"), { code: "INVALID_INPUT" })
  await assert.rejects(act("confirm"), { code: "INVALID_INPUT" })
  assert.equal(status()?.pending, undefined)
  assert.equal(status()?.current?.version, "0.0.2")
  assert.equal(status()?.previous?.version, "0.0.1")
  d.feed.data.revision++
  d.feed.data.shortcuts!.find((s) => s.id === launcher)!.sha256 = "b".repeat(64)
  await assert.rejects(refresh(p), { code: "VERIFY_FAILED" })
})

test("iCloud 링크는 서명된 허용 경로만 열고 사용자 확인을 기다린다", async () => {
  const url = "https://www.icloud.com/shortcuts/" + "a".repeat(32)
  const { d, act, saved, opened, status } = await setup(url)
  await act("get")
  assert.deepEqual(opened, [url])
  assert.deepEqual(saved, [])
  assert.ok(status()?.pending && !status()?.current)
  for (const patch of [
    { iCloudURL: url + "?next=x" },
    { iCloudURL: "scriptable:///run/Test" },
    { iCloudURL: url.replace(".com/", ".com.example/") },
    { asset: "../x.shortcut" },
    { name: "../name" },
    { name: "설정 시험" },
    { kind: ["launcher"] },
    { kind: "linked" },
  ]) {
    const bad = structuredClone(d.feed.data)
    Object.assign(bad.shortcuts!.find((s) => s.id === launcher)!, patch)
    assert.throws(() => validateRegistry(bad))
  }
})

test("실제 개발 번들의 URL은 해당 기능만 호출하고 사전 호출은 기존 출력을 유지한다", async () => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-launch-"))
  try {
    await writeTestDev(dir, key)
    const code = await readFile(join(dir, "standalone.js"), "utf8")
    const mock = await readFile("tests/fixtures/scriptable.js", "utf8")
    await runInNewContext(
      `${mock}
      async function runInline(){${code}}
      let battery = 0.83
      const copied = [], alerts = []
      const Pasteboard = { copyString: value => copied.push(value) }
      const Device = { batteryLevel: () => battery }
      class Notification { async schedule(){ alerts.push(this.body) } }
      ;(async()=>{
        args.queryParameters = {cutz:"test-value"}
        await call(undefined)
        verifyCondition(events.at(-1).includes("먼저 설치"), "미설치 안내")
        args.queryParameters = {}
        await call(undefined,"자동화 찾기","입력 시험","자동화 찾기","설정 시험","자동화 찾기","기본 시험")
        const original = importModule
        importModule = (path) => {
          verifyCondition(!path.endsWith("/manager.js"), "실행 중 Manager 불러오기 금지")
          return original(path)
        }
        args.queryParameters = {cutz:"test-basic"}
        await call(undefined)
        verifyCondition(events.at(-1).includes("기본 응답"), "기본 출력")
        events.length = 0
        args.queryParameters = {cutz:"test-text"}
        await call(undefined)
        verifyCondition(copied[0] === "하나\\n둘", "텍스트 복사")
        args.queryParameters = {cutz:"test-value"}
        await call(undefined)
        verifyCondition(alerts[0].includes("83%"), "실제 잔량")
        battery = 0.2
        await call(undefined)
        verifyCondition(events.at(-1).includes("20%") && alerts.length===1, "기준 미달")
        args.queryParameters = {cutz:"test-text",text:"foreign"}
        await call(undefined)
        verifyCondition(events.at(-1).includes("입력 형식") && copied.length===1, "외부 입력 차단")
        args.queryParameters = {cutz:"test-value"}
        verifyCondition((await call(textRequest)).ok, "사전 우선")
        verifyCondition(!events.includes("Cutz Manager"), "관리 화면 미표시")
      })()
    `,
      { decodeBase64: (value: string) => Array.from(Buffer.from(value, "base64")) }
    )
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("기본 메뉴의 상세 화면과 업데이트 목록은 같은 명령을 한 번만 표시한다", async () => {
  const { p } = await setup()
  const item = { id: textID, kind: "linked", name: "입력 시험", linked: "0.0.1", current: "0.0.1" }
  for (const [moduleUpdate, fileUpdate] of [[true, false], [false, true], [true, true]]) {
    const model = { githubUpdates: true, items: [{ ...item, moduleUpdate, fileUpdate }] }
    for (const tab of ["내 단축어", "업데이트"]) {
      const steps = tab === "내 단축어" ? [tab, "입력 시험 · 설치됨", "업데이트"] : [tab, "입력 시험 업데이트"]
      const command = await basicCommand({
        ...p.ui,
        async choose(_title, _message, labels) {
          const label = steps.shift()!
          assert.equal(labels.filter(x => x === label).length, 1)
          assert.doesNotMatch(labels.join(), /갱신|다시 받기|추가됨|모듈 업데이트|이전 파일|편집|ID 복사|새로고침/)
          return labels.indexOf(label)
        },
      }, model)
      assert.deepEqual(command, { action: "update", id: textID })
    }
  }
})

test("파일과 모듈이 함께 바뀌어도 업데이트는 한 항목이며 확인 대기 중에는 파일을 다시 받지 않는다", async () => {
  const { act, status, d, saved, ids } = await setup()
  await act("confirm", textID)
  const before = d.state()
  d.feed.data = structuredClone(sample.second)
  attach(d, d.feed.data, "0.0.2")
  d.choices.push(1)
  await act("updates")
  const choices = d.dialogs.find(dialog => dialog.includes("모두 업데이트"))!
  assert.equal(choices.match(/입력 시험/g)?.length, 1)
  assert.match(choices, /모두 업데이트 · 2개/)
  assert.notEqual(d.state().modules[textID].current.installId, before.modules[textID].current.installId)
  assert.equal(status(textID)?.current?.version, "0.0.1")
  assert.equal(status(textID)?.pending?.version, "0.0.2")
  assert.deepEqual(ids, [textID])
  assert.deepEqual(saved, ["입력 시험.shortcut"])
  await assert.rejects(act("update", textID), { code: "INVALID_INPUT" })
  await assert.rejects(act("get", textID), { code: "INVALID_INPUT" })
  assert.equal(saved.length, 1)
  await act("confirm", textID)
  assert.equal(status(textID)?.current?.version, "0.0.2")
  assert.equal(status(textID)?.pending, undefined)
})

test("단축어만 바뀌면 모듈을 재설치하지 않고 취소와 승인 결과를 구분한다", async () => {
  const { act, status, d, saved } = await setup()
  await act("confirm", textID)
  const before = d.state().modules[textID]
  d.feed.data.revision++
  attach(d, d.feed.data, "0.0.2")
  d.confirmations.push(false)
  d.choices.push(0)
  await act("updates")
  assert.match(d.dialogs.join("\n"), /입력 시험 업데이트/)
  assert.equal(status(textID)?.pending, undefined)
  assert.deepEqual(saved, [])
  await assert.rejects(act("confirm", textID), { code: "INVALID_INPUT" })
  await act("update", textID)
  assert.equal(status(textID)?.pending?.version, "0.0.2")
  const count = saved.length
  await act("updates")
  assert.match(d.dialogs.at(-1)!, /추가 확인/)
  assert.equal(saved.length, count)
  await act("cancelPending", textID)
  await act("update", textID)
  await act("confirm", textID)
  assert.deepEqual(d.state().modules[textID], before)
  assert.equal(status(textID)?.current?.version, "0.0.2")
  await act("updates")
  assert.match(d.dialogs.at(-1)!, /모두 최신/)
})

test("전용 링크가 바뀌면 그 단축어만 한 번 열고 같은 링크의 새 JS는 추가 확인 없이 설치한다", async () => {
  const prefix = "https://www.icloud.com/shortcuts/"
  const first = prefix + "1".repeat(32)
  const next = prefix + "2".repeat(32)
  const { d, p, act, opened, saved, ids, status } = await setup(undefined, first)
  await act("confirm", textID)
  const before = d.state().modules[textID]
  d.feed.data.revision++
  d.feed.data.modules.find(m => m.id === textID)!.iCloudURL = next
  await refresh(p)
  await act("update", textID)
  assert.deepEqual(opened, [next])
  assert.ok(status(textID)?.pending)
  await assert.rejects(act("update", textID), { code: "INVALID_INPUT" })
  await act("confirm", textID)
  assert.deepEqual(d.state().modules[textID], before)
  await assert.rejects(act("update", textID), { code: "INVALID_INPUT" })
  d.feed.data = structuredClone(sample.second)
  d.feed.data.revision += 2
  attach(d, d.feed.data, "0.0.2")
  d.feed.data.modules.find(m => m.id === textID)!.iCloudURL = next
  await refresh(p)
  await act("update", textID)
  assert.notEqual(d.state().modules[textID].current.installId, before.current.installId)
  assert.equal(status(textID)?.pending, undefined)
  assert.deepEqual(opened, [next])
  assert.deepEqual(saved, [])
  assert.deepEqual(ids, [])
})

test("같은 이름의 공통 실행기도 전용 단축어로 한 번만 전환한다", async () => {
  const { d, act, opened, saved, ids, status } = await setup()
  await act("confirm", textID)
  const before = d.state().modules[textID]
  const url = "https://www.icloud.com/shortcuts/" + "4".repeat(32)
  d.feed.data.revision++
  d.feed.data.modules.find(m => m.id === textID)!.iCloudURL = url
  d.choices.push(0)
  await act("updates")
  assert.deepEqual(opened, [url])
  assert.deepEqual(saved, [])
  assert.deepEqual(ids, [])
  await act("confirm", textID)
  assert.ok(status(textID)?.previous)
  await act("updates")
  assert.match(d.dialogs.at(-1)!, /모두 최신/)
  assert.deepEqual(d.state().modules[textID], before)
  assert.deepEqual(opened, [url])
})

test("접두어가 바뀐 기존 단축어는 새 이름의 링크를 한 번만 제안한다", async () => {
  const { d, p, act, opened, ids, saved } = await setup()
  await act("confirm", textID)
  const url = "https://www.icloud.com/shortcuts/" + "3".repeat(32)
  d.feed.data.revision++
  Object.assign(d.feed.data.modules.find(m => m.id === textID)!, { name: "Cutz 입력 시험", iCloudURL: url })
  await refresh(p)
  await act("update", textID)
  assert.deepEqual(opened, [url])
  await act("confirm", textID)
  await assert.rejects(act("update", textID), { code: "INVALID_INPUT" })
  await act("run", textID)
  assert.deepEqual(opened, [url])
  assert.match(d.dialogs.at(-1)!, /하나/)
  assert.deepEqual(ids, [])
  assert.deepEqual(saved, [])
})
