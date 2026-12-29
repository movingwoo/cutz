import { test } from "node:test"
import assert from "node:assert/strict"
import { sign } from "node:crypto"
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { runInNewContext } from "node:vm"
import { writeDev } from "../scripts/build.ts"
import { moduleFiles } from "../scripts/modules-dev.ts"
import { testSources } from "./fixtures/modules.ts"
import { digest } from "../src/core/crypto.ts"
import { inspect } from "../src/core/registry.ts"
import { key, device, fixtures, textID } from "./support.ts"
import type { Registry } from "../src/core/contracts.ts"

function signed(registry: Registry) {
  const data = Buffer.from(JSON.stringify(registry))
  return { registry: data, signature: sign(null, data, key) }
}

test("빈 둘러보기와 관리 도구를 구분하고 첫 개발 모듈을 가져와 바로 연결할 수 있다", async (t) => {
  const base = await mkdtemp(join(tmpdir(), "cutz-empty-"))
  t.after(() => rm(base, { recursive: true, force: true }))
  const empty = await mkdtemp(join(base, "empty-"))
  const initial = await writeDev(base, key, empty)
  assert.deepEqual(initial.modules, [])
  const code = await readFile(join(base, "standalone.js"), "utf8")
  const dir = join(base, "CutzModules")
  await moduleFiles(base, key, dir, 2, undefined, empty)
  assert.deepEqual((await readdir(dir)).sort(), ["registry.json", "registry.sig"])
  const next = await moduleFiles(base, key, dir, 3, textID, await testSources(base))
  assert.deepEqual(next.modules.map((item) => item.id), [textID])
  assert.deepEqual(next.manager, initial.manager)
  const cloud = Object.fromEntries(await Promise.all((await readdir(dir)).map(async (name) =>
    [name, (await readFile(join(dir, name))).toString("base64")])))
  const mock = await readFile("tests/fixtures/scriptable.js", "utf8")
  await runInNewContext(`${mock}
    async function runInline(){${code}}
    const Safari = {open(){}}, DocumentPicker = {exportData: async (_, name) => [name]}
    const Pasteboard = {copyString: id => verifyCondition(id === textRequest.id, "첫 모듈 ID")}
    const lists = [], sheet = Alert.prototype.presentSheet
    Alert.prototype.presentSheet = function() {
      lists.push({title: this.title, labels: this.actions})
      return sheet.call(this)
    }
    ;(async () => {
      await call(undefined, "둘러보기")
      verifyCondition(events.includes("Cutz Manager 등록된 모듈이 없습니다."), "빈 목록 안내")
      verifyCondition(lists.every(x=>x.labels.join()==="둘러보기,내 단축어,업데이트,설정"), "빈 목록에 관리 도구 숨김")
      verifyCondition((await call(textRequest)).error.code === "NOT_INSTALLED", "초기 상태")
      for (const [name, data] of Object.entries(cloud))
        files.set("/cloud/CutzModules/" + name, Data.fromBase64String(data))
      args.queryParameters = {menu:"tools"}
      await call(undefined, "개발 모듈 가져오기")
      verifyCondition(lists.some(x=>x.title==="관리 도구" && x.labels.includes("Cutz Manager") && x.labels.includes("Cutz 목록 확인")), "별도 관리 도구")
      args.queryParameters = {}
      await call(undefined, "둘러보기", "입력 시험", "받기")
      verifyCondition(lists.some(x=>x.title==="Cutz Manager" && x.labels.join()==="입력 시험"), "가져온 모듈만 노출")
      await call(undefined, "내 단축어", "입력 시험", "추가 확인")
      verifyCondition((await call(textRequest)).data.text === textRequest.input.text, "첫 모듈 실행")
    })()`,
    { cloud, decodeBase64: (s: string) => Array.from(Buffer.from(s, "base64")) }
  )
})

test("개발 빌드는 지정한 JS만 생성하고 직전에 갱신한 다른 모듈과 기본 설치본을 유지한다", async (t) => {
  const base = await mkdtemp(join(tmpdir(), "cutz-select-"))
  t.after(() => rm(base, { recursive: true, force: true }))
  const root = await testSources(base)
  const original = await writeDev(base, key, root)
  const startup = await readFile(join(base, "standalone.js"))
  const last = join(base, "CutzModules")
  const next = join(base, "single")
  const previous = await moduleFiles(base, key, last, 2, "test-value", root)
  assert.deepEqual((await readdir(last)).sort(), ["registry.json", "registry.sig", "test-value-0.0.1.js"])
  const other = previous.modules.find((item) => item.id === "test-value")!
  other.description += " · 이전 변경"
  const raw = signed(previous)
  await writeFile(join(last, "registry.json"), raw.registry)
  await writeFile(join(last, "registry.sig"), raw.signature)
  const selected = await moduleFiles(base, key, next, 3, textID, root)
  assert.deepEqual((await readdir(next)).sort(), ["registry.json", "registry.sig", "test-text-0.0.1.js"])
  assert.deepEqual(selected.modules.find((item) => item.id === other.id), other)
  assert.deepEqual(selected.manager, original.manager)
  assert.deepEqual(selected.shortcuts, original.shortcuts)
  assert.deepEqual(await readFile(join(base, "standalone.js")), startup)
  await assert.rejects(moduleFiles(base, key, next, 2, textID, root))
  await assert.rejects(moduleFiles(base, key, next, 4, "../manager", root))
})

test("개발 모듈은 동일한 기본 설치의 JS만 교체하고 새 모듈도 같은 실행기로 연결한다", async (t) => {
  const base = await mkdtemp(join(tmpdir(), "cutz-dev-modules-"))
  t.after(() => rm(base, { recursive: true, force: true }))
  const dir = join(base, "CutzModules")
  const root = await testSources(base)
  const original = await writeDev(base, key, root)
  const initial = await readFile(join(base, "standalone.js"), "utf8")
  const update = await moduleFiles(base, key, dir, 2, undefined, root)
  assert.deepEqual(update.manager, original.manager)
  assert.deepEqual(update.shortcuts, original.shortcuts)
  assert.deepEqual(
    (await readdir(dir)).sort(),
    ["registry.json", "registry.sig", ...original.modules.map((m) => m.asset)].sort()
  )
  assert.equal(await readFile(join(base, "standalone.js"), "utf8"), initial)
  const app = device(await fixtures())
  assert.throws(() => inspect(app.p, signed(update)), { code: "VERIFY_FAILED" })
  const newCode = Buffer.from('module.exports={run: (input)=>({text:"새 모듈 결과"})}')
  const mod = update.modules.find((m) => m.id === textID)!
  Object.assign(mod, { bytes: newCode.length, sha256: digest(newCode) })
  const fresh = Buffer.from('module.exports={run:()=>({text:"새 기능"})}')
  const extra = {
    ...mod,
    id: "extra",
    name: "시험 기능",
    input: "none" as const,
    launch: undefined,
    asset: "extra-0.0.1.js",
    bytes: fresh.length,
    sha256: digest(fresh),
  }
  update.modules.push(extra)
  const invalid = structuredClone(update)
  invalid.manager.changes += "변경"
  const older = structuredClone(update)
  older.revision = 3
  const foreign = structuredClone(update)
  foreign.moduleBase = "b".repeat(64)
  const seed = [foreign, invalid, update, older].map((r) => {
    const raw = signed(r)
    return {
      "registry.json": raw.registry.toString("base64"),
      "registry.sig": raw.signature.toString("base64"),
      [mod.asset]: newCode.toString("base64"),
      [extra.asset]: fresh.toString("base64"),
    }
  })
  const mock = await readFile("tests/fixtures/scriptable.js", "utf8")
  await runInNewContext(
    `${mock}
    async function runInline(){${initial}}
    const id="test-text", saved=[], copied=[], screens=[], errors=[]
    const state=()=>JSON.parse(files.get("/library/CutzDev/${update.moduleBase}/state.json").toRawString())
    const Pasteboard={copyString: id=>copied.push(id)}
    const Safari={open(){}}
    const DocumentPicker={exportData:async(d,n)=>{saved.push(n);return [n]}}
    const setCloud=(values)=>{
      for(const [key,value] of Object.entries(values))files.set("/cloud/CutzModules/"+key,Data.fromBase64String(value))
    }
    let commands=[],close
    const evaluate=WebView.prototype.evaluateJavaScript
    WebView.prototype.present=async function(full) {
      if(full===false)return new Promise(resolve=>{close=resolve})
    }
    WebView.prototype.evaluateJavaScript=async function(source,callback){
      if(source.includes('getElementById("text")'))return evaluate(source,callback)
      return evaluateDashboard(this,source,callback,(q)=>{
        if(q.type==="model"){
          screens.push(q.model)
          if(!commands.length){close();return null}
          return commands.shift()
        }
        if(q.title==="작업을 완료하지 못했습니다")errors.push(q.message)
        return true
      })
    }
    async function manage(...actions) {
      commands=actions.map(a=>typeof a==="string"?{action:a,id}:a)
      args.queryParameters={menu:"web"}
      await call(undefined)
      args.queryParameters={}
      verifyCondition(commands.length===0,"명령 처리")
    }
    ;(async()=>{
      await manage("get","confirm")
      const before=state()
      verifyCondition(before.modules[id] && before.shortcuts[id].current,"초기 설치")
      for(const i of [0,1,2]){
        setCloud(seed[i])
        if(i===2)files.set("/cloud/CutzModules/${mod.asset}",Data.fromString("invalid"))
        await manage("importModules")
        verifyCondition(errors.length===i+1 && state().latestVerified.revision===1,"다른 기본 목록, 변경된 Manager, 손상 JS 거부")
      }
      setCloud(seed[2])
      await manage("importModules")
      verifyCondition(screens.at(-1).items.find(i=>i.id===id).moduleUpdate,"모듈 변경 감지")
      verifyCondition(!screens.at(-1).items.find(i=>i.id===id).fileUpdate,"단축어 교체 없음")
      verifyCondition((await call(textRequest)).data.text.includes("하나"),"승인 전 기존 동작")
      await manage("module")
      verifyCondition((await call(textRequest)).data.text==="새 모듈 결과","교체한 JS 실행")
      verifyCondition(state().manager.current.installId===before.manager.current.installId,"Manager 설치 유지")
      verifyCondition(JSON.stringify(state().shortcuts)===JSON.stringify(before.shortcuts) && saved.length===1,"단축어 설치 유지")
      await manage("restore")
      verifyCondition((await call(textRequest)).data.text.includes("하나"),"이전 JS 복원")
      await manage({action:"get",id:"extra"},{action:"confirm",id:"extra"})
      verifyCondition(copied.at(-1)==="extra" && saved.at(-1)==="시험 기능.shortcut","새 모듈도 같은 서명본으로 연결")
      args.queryParameters={cutz:"extra"}
      await call(undefined)
      verifyCondition(events.at(-1).includes("새 기능"),"기존 Scriptable 시작 코드에서 신규 ID 실행")
      args.queryParameters={}
      setCloud(seed[3])
      await manage("importModules")
      setCloud(seed[2])
      await manage("importModules")
      verifyCondition(state().latestVerified.revision===3 && errors.length===4,"번호 역행 금지")
    })()
  `,
    { seed, decodeBase64: (s: string) => Array.from(Buffer.from(s, "base64")) }
  )
})
