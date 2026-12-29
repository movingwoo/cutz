import assert from "node:assert/strict"
import { mkdtemp, readFile, writeFile, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { runInNewContext } from "node:vm"
import { writeDev } from "../scripts/build.ts"
import { writeDevUpdates } from "../scripts/dev-updates.ts"
import { moduleFiles } from "../scripts/modules-dev.ts"
import { embedded, inline, json, publicBase64, signedBytes, temporaryKey } from "../scripts/pipeline.ts"
import { digest, verifyFile } from "../src/core/crypto.ts"
import { validateRegistry } from "../src/core/validation.ts"
import type { Registry } from "../src/core/contracts.ts"
import { testSources } from "./fixtures/modules.ts"

const mock = await readFile("tests/fixtures/scriptable.js", "utf8")
const decodeBase64 = (text: string) => Buffer.from(text, "base64")

test("공개 테스트용 GitHub 목록과 모든 실행 파일이 단축어의 개발 키와 일치한다", async () => {
  const { verifier } = await import("../src/bootstrap/signature.ts")
  const { testInstallerKey } = await import("../src/bootstrap/test-installer.ts")
  const envelope = JSON.parse(await readFile("install/updates/registry.json", "utf8"))
  assert.ok(verifier(decodeBase64(testInstallerKey))(Buffer.from(envelope.registry), decodeBase64(envelope.signature)))
  const registry: unknown = JSON.parse(envelope.registry)
  validateRegistry(registry)
  assert.equal(registry.devUpdate, 1)
  const current = registry.shortcuts!.find(s => s.kind === "template")!
  for (const [hash, content] of Object.entries<{registry: string; signature: string}>(envelope.compatible ?? {})) {
    assert.ok(verifier(decodeBase64(testInstallerKey))(Buffer.from(content.registry), decodeBase64(content.signature)))
    const compatible: unknown = JSON.parse(content.registry)
    validateRegistry(compatible)
    assert.equal(hash, digest(Buffer.from(JSON.stringify(compatible.shortcuts))))
    const initial = compatible.shortcuts!.find(s => s.kind === "template")!
    const expected: Registry = { ...registry, shortcuts: compatible.shortcuts }
    if (current.sha256 !== initial.sha256) expected.coreTemplate = { sha256: current.sha256, bytes: current.bytes }
    assert.deepEqual(compatible, expected)
  }
  for (const item of [registry.manager, ...registry.modules])
    verifyFile(await readFile("install/updates/" + item.sha256 + ".js"), item)
})

test("GitHub 모듈 한 개만 갱신하면 Manager와 다른 모듈, 기존 JS는 유지한다", async t => {
  const root = await mkdtemp(join(tmpdir(), "cutz-github-module-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  const key = temporaryKey()
  const dir = join(root, "updates"), assets = join(root, "assets")
  const base = await writeDev(root, key, await testSources(root, 1), [])
  const earlier = structuredClone(base)
  earlier.shortcuts![0].changes = "이전 실행기"
  await writeDevUpdates(dir, earlier, key, join(root, "CutzDev", base.tag))
  const first = await writeDevUpdates(dir, base, key, join(root, "CutzDev", base.tag))
  const id = "test-text"
  const selected = await moduleFiles(root, key, assets, first.revision + 1, id, await testSources(root))
  const second = await writeDevUpdates(dir, selected, key, assets, id)
  assert.ok(second.revision > first.revision)
  assert.deepEqual(second.manager, first.manager)
  assert.deepEqual(second.shortcuts, first.shortcuts)
  const envelope = JSON.parse(await readFile(join(dir, "registry.json"), "utf8"))
  const entry = envelope.compatible[digest(Buffer.from(JSON.stringify(earlier.shortcuts)))]
  assert.deepEqual(JSON.parse(entry.registry), { ...second, shortcuts: earlier.shortcuts })
  assert.deepEqual(second.modules.filter(m => m.id !== id), first.modules.filter(m => m.id !== id))
  const next = second.modules.find(m => m.id === id)!
  assert.notEqual(next.sha256, first.modules.find(m => m.id === id)!.sha256)
  for (const item of [first.manager, ...first.modules, next])
    verifyFile(await readFile(join(dir, item.sha256 + ".js")), item)
  assert.deepEqual(await writeDevUpdates(dir, selected, key, assets, id), second)
})

// Core에 포함된 파일과 해시가 같으면 다운로드 없이 설치되므로 서버 쪽 사본만 변경한다.
async function changeRemoteAsset(assets: string, item: Registry["manager"] | Registry["modules"][number]) {
  const path = join(assets, item.asset)
  const code = Buffer.concat([await readFile(path), Buffer.from("\n// next")])
  await writeFile(path, code)
  Object.assign(item, { sha256: digest(code), bytes: code.length })
}

test("GitHub에서 서명된 개발판을 확인하고 개별 승인, 모두 업데이트, 오프라인 복원을 처리한다", async t => {
  const root = await mkdtemp(join(tmpdir(), "cutz-github-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  const key = temporaryKey()
  const before = join(root, "before"), next = join(root, "next")
  await writeDev(before, key, await testSources(root, 1), [])
  const original = await readFile(join(before, "standalone.js"), "utf8")
  const updateDir = join(root, "updates")
  const base = await writeDev(next, key, await testSources(root), [])
  const assets = join(next, "CutzDev", base.tag)
  await changeRemoteAsset(assets, base.manager)
  await changeRemoteAsset(assets, base.modules.find(m => m.id === "test-value")!)
  const list = await writeDevUpdates(updateDir, base, key, assets)
  assert.deepEqual(await writeDevUpdates(updateDir, base, key, assets), list)
  const remote: Record<string, string> = {}
  for (const file of await readdir(updateDir)) remote[file] = await readFile(join(updateDir, file), "base64")
  const sign = (data: Registry) => Buffer.from(json({
    registry: json(data), signature: signedBytes(Buffer.from(json(data)), key).toString("base64"),
  })).toString("base64")
  const stale = sign({ ...list, revision: list.revision - 1 })
  const clash = sign({ ...list, manager: { ...list.manager, changes: "충돌" } })
  const foreign = sign({ ...list, shortcuts: [] })
  const invalid = Buffer.from(json({ registry: json(list), signature: Buffer.alloc(64).toString("base64") })).toString("base64")
  const hash = digest(await readFile(join(before, "CutzDev", base.tag, "registry.json")))
  await runInNewContext(`${mock}
    async function runInline(){${original}}
    const check=verifyCondition, requests=[], id="test-text"
    const Safari={open(){throw Error("unexpected shortcut")}},DocumentPicker={}
    const state=()=>JSON.parse(files.get("/library/CutzDev/${hash}/state.json").toRawString())
    const update=(...items)=>call(undefined,"업데이트","GitHub 업데이트 확인",...items)
    const installed=()=>state().modules[id].current.installId
    let corrupt=false, api=false, offline=false, manifest=remote["registry.json"]
    const alert=Alert.prototype.presentAlert
    let decline=false
    Alert.prototype.presentAlert=function(){
      check(!files.has("/library/CutzDev/${hash}/state.lock"),"no lock during approval")
      if(decline && this.title==="Manager 업데이트")return -1
      return alert.call(this)
    }
    Request.prototype.load=async function(){
      check(!files.has("/library/CutzDev/${hash}/state.lock"),"no lock during download")
      check(this.onRedirect()===null && this.headers["User-Agent"]==="Cutz-Core","fixed host")
      const name=this.url.split("?")[0].split("/").at(-1)
      requests.push(name)
      if(offline)throw Error("offline")
      if(api && this.url.startsWith("https://raw.githubusercontent.com/")){
        this.response={statusCode:503}
        return Data.fromString("")
      }
      if(api)check(this.url.startsWith("https://api.github.com/repos/movingwoo/cutz/contents/install/updates/"),"API fallback")
      this.response={statusCode:200}
      if(name==="registry.json")return Data.fromBase64String(manifest)
      return corrupt ? Data.fromString("bad") : Data.fromBase64String(remote[name])
    }
    ;(async()=>{
      await call(undefined,"둘러보기","입력 시험","기존 단축어 연결","둘러보기","설정 시험","기존 단축어 연결")
      const old=state()
      check(!requests.length && old.modules[id] && old.modules["test-value"],"offline initial install")
      const valid=manifest
      for (manifest of [invalid,foreign]) {
        await update()
        check(state().generation===old.generation,"invalid registry")
      }
      api=true
      manifest=valid
      requests.length=0
      await update(-1)
      check(requests.join()==="registry.json,registry.json" && installed()===old.modules[id].current.installId,"preview only")
      api=false
      const generation=state().generation
      for(manifest of [stale,clash]){
        await update()
        check(state().generation===generation,"sequence")
      }
      manifest=valid
      corrupt=true
      await update("입력 시험")
      check(installed()===old.modules[id].current.installId,"corrupt JS")
      corrupt=false
      requests.length=0
      await update("입력 시험")
      check(requests.length===2 && installed()!==old.modules[id].current.installId,"one JS")
      check(state().manager.current.installId===old.manager.current.installId,"manager unchanged")
      check((await call(textRequest)).data.text===textRequest.input.text,"new module")
      decline=true
      requests.length=0
      await update("Manager")
      check(requests.length===1 && state().manager.current.installId===old.manager.current.installId,"approval first")
      decline=false
      requests.length=0
      await update("모두 업데이트")
      const updated=state()
      check(requests.length===3 && requests.at(-1)==="${list.manager.sha256}.js","only changed assets, manager last")
      check(updated.manager.previous.installId===old.manager.current.installId,"manager rollback point")
      check(updated.modules["test-value"].previous.installId===old.modules["test-value"].current.installId,"other module")
      check(JSON.stringify(updated.shortcuts)===JSON.stringify(old.shortcuts),"receipts unchanged")
      await update()
      check(events.some(e=>e.includes("모두 최신")),"no repeat")
      offline=true
      requests.length=0
      await call(undefined,"둘러보기","기본 시험","기존 단축어 연결")
      check(state().modules["test-basic"] && !requests.length,"local asset still available")
      await call(undefined,"내 단축어","입력 시험","이전 버전 복원")
      await call(undefined,"설정","Manager 복구","직전 버전 복원")
      check(state().manager.current.installId===old.manager.current.installId,"restored manager")
      check((await call(textRequest)).data.text.startsWith("v1 ") && !requests.length,"offline rollback")
    })()
  `,{decodeBase64,remote,stale,clash,foreign,invalid})
})

test("이전 테스트판에서 첫 Manager 업데이트를 취소하거나 실패해도 설치 이력이 유지된다", async t => {
  const root = await mkdtemp(join(tmpdir(), "cutz-first-update-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  const key = temporaryKey()
  const previous = await writeDev(root, key, await testSources(root, 1))
  const old = join(root, "CutzDev", previous.tag)
  delete previous.manager.githubUpdates
  previous.shortcuts![0].changes = "Cutz Test에서 실행"
  // 예전 Manager는 moduleBase가 있으면 최초 목록 외에는 거부한다.
  // 복원 후에는 검증을 맡은 시작 코드에서 구형 Manager에 전달한 목록을 확인한다.
  const original = Buffer.concat([await readFile(join(old, previous.manager.asset)), Buffer.from(`
    const first = module.exports.main
    module.exports.main = async (request, p) => {
      const raw = await p.source.readRegistry()
      const list = JSON.parse(p.decode(raw.registry))
      if (!list.devUpdate) return first(request, p)
      if (p.moduleBase || !p.verifySignature(raw.registry, raw.signature)) throw Error("legacy catalog")
      const damaged = raw.registry.slice()
      damaged[0] ^= 1
      if (p.verifySignature(damaged, raw.signature)) throw Error("invalid signature")
      await p.ui.show("기존 Manager", "목록 확인")
    }
  `)])
  Object.assign(previous.manager, { sha256: digest(original), bytes: original.length })
  await writeFile(join(old, previous.manager.asset), original)
  const registry = Buffer.from(json(previous))
  await writeFile(join(old, "registry.json"), registry)
  await writeFile(join(old, "registry.sig"), signedBytes(registry, key))
  const sample = await embedded(join(root, "CutzDev"), previous)
  const before = await inline({ registry, sample }, "기존 설치", publicBase64(key))
  const dir = join(root, "next")
  const base = await writeDev(dir, key, await testSources(root), [digest(registry)])
  const current = await readFile(join(dir, "standalone.js"), "utf8")
  const out = join(root, "updates")
  const assets = join(dir, "CutzDev", base.tag)
  await changeRemoteAsset(assets, base.manager)
  await writeDevUpdates(out, { ...base, shortcuts: previous.shortcuts }, key, assets)
  const updates = await writeDevUpdates(out, base, key, assets)
  const manifest = await readFile(join(out, "registry.json"), "base64")
  const js = await readFile(join(out, updates.manager.sha256 + ".js"), "base64")
  await runInNewContext(`${mock}
    async function original(){${before}}
    async function next(){${current}}
    let runInline=original
    const Safari={open(){}},DocumentPicker={}
    const state=()=>JSON.parse(files.get("/library/CutzDev/${digest(registry)}/state.json").toRawString())
    const check=verifyCondition,requests=[]
    let broken=false,decline=false
    const alert=Alert.prototype.presentAlert
    Alert.prototype.presentAlert=function(){
      if(decline && this.title==="Manager 업데이트")return -1
      return alert.call(this)
    }
    Request.prototype.load=async function(){
      requests.push(this.url)
      this.response={statusCode:200}
      if(this.url.includes("registry.json"))return Data.fromBase64String(manifest)
      return broken?Data.fromString("broken"):Data.fromBase64String(js)
    }
    ;(async()=>{
      await call(undefined,"둘러보기","입력 시험","기존 단축어 연결")
      const before=state()
      runInline=next
      await call(undefined,"기존 Manager 열기")
      check((await call(textRequest)).ok&&!requests.length,"no implicit update")
      decline=true
      await call(undefined,"GitHub 업데이트 확인")
      check(requests.length===1 && JSON.stringify(state())===JSON.stringify(before),"decline")
      decline=false
      broken=true
      await call(undefined,"GitHub 업데이트 확인")
      check(requests.at(-1)?.endsWith("/${updates.manager.sha256}.js"),"Manager 다운로드 시도")
      check(JSON.stringify(state())===JSON.stringify(before),"failed first update")
      broken=false
      await call(undefined,"GitHub 업데이트 확인")
      const after=state()
      check(after.manager.previous.installId===before.manager.current.installId,"prior manager")
      check(after.manager.current.sha256==="${updates.manager.sha256}","current manager")
      check(JSON.stringify(after.modules)===JSON.stringify(before.modules),"module preserved")
      check(JSON.stringify(after.shortcuts)===JSON.stringify(before.shortcuts),"shortcut preserved")
      check((await call(textRequest)).ok && events.filter(s=>s.startsWith("Cutz 시작하기")).length===1,"no reinstall")
      await call(undefined,"설정","Manager 복구","직전 버전 복원")
      const count=requests.length
      await call(undefined,"기존 Manager 열기")
      check(events.includes("기존 Manager 목록 확인"),"verified legacy catalog")
      check(requests.length===count && state().manager.current.installId===before.manager.current.installId,"legacy rollback")
    })()
  `, { decodeBase64, manifest, js })
})

test("Core 교체 후 저장된 목록을 갱신하고 다시 받기에는 새 공통 실행기를 쓴다", async t => {
  const root = await mkdtemp(join(tmpdir(), "cutz-core-catalog-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  const key = temporaryKey()
  const initial = join(root, "initial"), updates = join(root, "updates")
  const source = await testSources(root)
  const list = await writeDev(initial, key, source, [])
  const dir = join(initial, "CutzDev", list.tag)
  const template = list.shortcuts!.find(s => s.kind === "template")!
  const current = await readFile(join(dir, template.asset))
  const old = Buffer.from("fixture launcher")
  Object.assign(template, { sha256: digest(old), bytes: old.length })
  await writeFile(join(dir, template.asset), old)
  const manager = Buffer.concat([await readFile(join(dir, list.manager.asset)), Buffer.from("\n// fixture")])
  Object.assign(list.manager, { sha256: digest(manager), bytes: manager.length })
  await writeFile(join(dir, list.manager.asset), manager)
  list.modules = list.modules.filter(m => m.id === "test-text")
  const raw = Buffer.from(json(list))
  await writeFile(join(dir, "registry.json"), raw)
  await writeFile(join(dir, "registry.sig"), signedBytes(raw, key))
  await writeDevUpdates(updates, list, key, dir)
  const sample = await embedded(join(initial, "CutzDev"), list)
  const first = await inline({ registry: raw, sample, updateBases: [] }, "기기", publicBase64(key))
  const latest = join(root, "latest")
  await writeDev(latest, key, source, [digest(raw)], updates)
  const core = await readFile(join(latest, "standalone.js"), "utf8")
  const remote = await readFile(join(updates, "registry.json"), "base64")
  await runInNewContext(`${mock}
    async function initial(){${first}}
    async function latest(){${core}}
    let runInline=initial, requests=0
    const check=verifyCondition, saved=[], copied=[], lists=[]
    const Safari={open(){throw Error("unexpected link")}}
    const DocumentPicker={exportData:async (data,file)=>{saved.push(data.getBytes());return [file]}}
    const Pasteboard={copyString:id=>copied.push(id)}
    const sheet=Alert.prototype.presentSheet
    Alert.prototype.presentSheet=function(){lists.push(this.actions);return sheet.call(this)}
    const state=()=>JSON.parse(files.get("/library/CutzDev/${digest(raw)}/state.json").toRawString())
    Request.prototype.load=async function(){
      requests++
      check(this.url.includes("registry.json"),"Core에 포함된 파일은 다시 받지 않음")
      this.response={statusCode:200}
      return Data.fromBase64String(remote)
    }
    ;(async()=>{
      await call(undefined,"둘러보기","입력 시험","기존 단축어 연결")
      const before=state()
      runInline=latest
      check((await call(textRequest)).ok && JSON.stringify(state())===JSON.stringify(before),"자동화가 목록을 바꾸지 않음")
      const snapshot=new Map(files)
      const alert=Alert.prototype.presentAlert
      Alert.prototype.presentAlert=function(){
        return this.title==="Manager 업데이트"?-1:alert.call(this)
      }
      await call(undefined)
      check(state().manager.current.installId===before.manager.current.installId,"Manager 갱신 취소")
      check(state().latestVerified.revision>before.latestVerified.revision&& !requests,"새 목록만 적용")
      Alert.prototype.presentAlert=alert
      files.clear()
      for(const [path,value] of snapshot)files.set(path,value)
      await call(undefined)
      check(state().manager.previous?.installId===before.manager.current.installId, "사용자 승인 후 Manager 한 번 갱신")
      lists.length=0
      await call(undefined,"둘러보기",-1,-1)
      check(lists.some(items=>items.includes("기본 시험")),"Core 교체 후 새 모듈 표시")
      check(!requests && JSON.stringify(state().modules)===JSON.stringify(before.modules),"설치 이력과 오프라인 유지")
      check(JSON.stringify(state().shortcuts)===JSON.stringify(before.shortcuts),"승인 전 추가 기록 보존")
      await call(undefined,"내 단축어","입력 시험","업데이트")
      check(saved.length===1&&saved[0].join()===expected.join()&&copied[0]==="test-text","새 실행기 저장")
      await call(undefined,"내 단축어","입력 시험","추가 확인")
      check(state().shortcuts["test-text"].current.sha256==="${digest(current)}","갱신 확인")
      await call(undefined,"둘러보기","기본 시험","받기")
      check(saved.length===2&&saved[1].join()===expected.join()&&copied[1]==="test-basic","새 모듈도 현재 실행기")
      await call(undefined,"내 단축어","기본 시험","추가 확인")
      check(state().modules["test-basic"]&&!requests,"Core에 포함된 새 모듈 설치")
      await call(undefined,"내 단축어","입력 시험","재설치","최신 배포본에서 설치")
      check(requests===1 && (await call(textRequest)).ok,"모듈 최신 배포본 확인")
      await call(undefined,"설정","Manager 복구","최신 배포본에서 설치")
      check(requests===2 && (await call(textRequest)).ok,"Manager 최신 배포본 확인")
      const generation=state().generation
      await call(undefined)
      check(state().generation===generation&&requests===2,"같은 목록과 Manager 재적용 방지")
    })()
  `, { decodeBase64, expected: Array.from(current), remote })
})
