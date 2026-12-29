import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test, type TestContext } from "node:test"
import { runInNewContext } from "node:vm"
import { compileModule, inline, json, makeRelease, signedBytes } from "../scripts/pipeline.ts"
import { stageModule, verifyPublished } from "../scripts/module-release.ts"
import { digest } from "../src/core/crypto.ts"
import { bytes, key, pub, textID, valueID } from "./support.ts"
import { testSources } from "./fixtures/modules.ts"

const origin = "https://github.com/cutz-test/manager"
const api = "https://api.github.com/repos/cutz-test/manager"
const contents = api + "/contents/published/"
const shortcutURL = "https://www.icloud.com/shortcuts/" + "a".repeat(32)

test("개발용과 배포용 링크 중 대상에 맞는 링크만 서명하며 다른 환경으로 대체하지 않는다", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-links-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const moduleRoot = await testSources(dir)
  const path = join(moduleRoot, textID, "manifest.json")
  const manifest = JSON.parse(await readFile(path, "utf8"))
  const devICloudURL = "https://www.icloud.com/shortcuts/" + "b".repeat(32)
  const write = (links: object) => writeFile(path, json({ ...manifest, ...links }))
  const build = (development = false) => compileModule(textID, { moduleRoot, development })
  await write({ devICloudURL, iCloudURL: shortcutURL })
  const dev = await build(true)
  const release = await build()
  assert.equal(dev.item.iCloudURL, devICloudURL)
  assert.equal(release.item.iCloudURL, shortcutURL)
  assert.deepEqual(dev.code, release.code)
  assert.ok(!JSON.stringify(release.item).includes(devICloudURL))
  await write({ devICloudURL })
  assert.equal((await build()).item.iCloudURL, undefined)
  await write({ iCloudURL: shortcutURL })
  assert.equal((await build(true)).item.iCloudURL, undefined)
  await write({ devICloudURL, iCloudURL: devICloudURL })
  await assert.rejects(build(), /구분/)
  await write({ devICloudURL: shortcutURL + "?url=other" })
  await assert.rejects(build(true), /iCloud/)
})

async function workspace(t: TestContext) {
  const base = await mkdtemp(join(tmpdir(), "cutz-feed-"))
  t.after(() => rm(base, { recursive: true, force: true }))
  const dir = join(base, "published")
  const moduleRoot = await testSources(base)
  const { item, code } = await compileModule(textID, { moduleRoot })
  item.iCloudURL = shortcutURL
  const other = await compileModule(valueID, { moduleRoot })
  await stageModule(dir, key, item, code)
  await stageModule(dir, key, other.item, other.code)
  const nextCode = bytes('module.exports={run:()=>({text:"변경한 JS"})}')
  const next = { ...item, version: "0.2.0", asset: textID + "-0.2.0.js", sha256: digest(nextCode), bytes: nextCode.length }
  return { dir, item, code, next, nextCode, other, moduleRoot }
}

test("선택한 모듈의 설명과 서명 및 JS만 바뀌며 같은 버전 덮어쓰기와 버전 하락을 거부한다", async (t) => {
  const { dir, item, code, next, nextCode, other } = await workspace(t)
  const original = await verifyPublished(dir, pub)
  const signature = await readFile(join(dir, "modules", valueID + ".sig"))
  assert.equal(await stageModule(dir, key, item, code), false)
  await assert.rejects(stageModule(dir, key, { ...item, description: "변경" }, code), /버전을 올리세요/)
  await assert.rejects(stageModule(dir, key, { ...next, name: other.item.name }, nextCode), /중복/)
  await assert.rejects(compileModule("../manager"))
  assert.equal(await stageModule(dir, key, next, nextCode), true)
  await assert.rejects(stageModule(dir, key, item, code), /버전을 올리세요/)
  const changed = await verifyPublished(dir, pub)
  assert.deepEqual(changed.get(valueID), original.get(valueID))
  assert.deepEqual(await readFile(join(dir, "modules", valueID + ".sig")), signature)
  assert.deepEqual((await readdir(join(dir, "assets"))).sort(), [item.asset, other.item.asset, next.asset].sort())
  assert.deepEqual((await readdir(dir)).sort(), ["assets", "modules"])
  await writeFile(join(dir, "modules", textID + ".sig"), Buffer.alloc(64))
  await assert.rejects(verifyPublished(dir, pub), /서명 오류/)
})

async function snapshot(dir: string) {
  const entries = []
  const urls: Record<string, string> = {}
  for (const name of await readdir(join(dir, "modules"))) {
    const body = await readFile(join(dir, "modules", name))
    const sha = createHash("sha1").update(body).digest("hex")
    entries.push({ type: "file", name, sha })
    urls[api + "/git/blobs/" + sha] = body.toString("base64")
  }
  for (const name of await readdir(join(dir, "assets")))
    urls[contents + "assets/" + name] = (await readFile(join(dir, "assets", name))).toString("base64")
  urls[contents + "modules"] = Buffer.from(JSON.stringify(entries)).toString("base64")
  return urls
}

test("GitHub 모듈 새로고침은 Release를 건드리지 않고 변경한 설명만 확인하며 승인 후 JS 한 개를 받는다", async (t) => {
  const { dir, item, next, nextCode, moduleRoot } = await workspace(t)
  const core = join(dir, "release")
  const base = await makeRelease({ dir: core, key })
  assert.equal(base.moduleFeed, 1)
  assert.deepEqual(base.modules, [])
  assert.deepEqual((await readdir(core)).filter((name) => name.endsWith(".js")), [base.manager.asset])
  const versions = [await snapshot(dir)]
  await stageModule(dir, key, next, nextCode)
  versions.push(await snapshot(dir))
  const extra = await compileModule("test-basic", { moduleRoot })
  await stageModule(dir, key, extra.item, extra.code)
  versions.push(await snapshot(dir))
  const path = join(dir, "modules", textID)
  const bad = Buffer.from(json({ schema: 1, kind: "module", module: { ...next, description: "같은 버전 변경" } }))
  await writeFile(path + ".json", bad)
  await writeFile(path + ".sig", signedBytes(bad, key))
  versions.push(await snapshot(dir))
  await writeFile(path + ".sig", Buffer.alloc(64))
  versions.push(await snapshot(dir))
  const coreURLs: Record<string, string> = {}
  for (const name of await readdir(core)) {
    const url = origin + "/releases/" + (name.startsWith("registry.") ? "latest/download/" : "download/" + base.tag + "/")
    coreURLs[url + name] = (await readFile(join(core, name))).toString("base64")
  }
  const bootstrap = await inline(false, origin, pub)
  const mock = await readFile("tests/fixtures/scriptable.js", "utf8")
  await runInNewContext(
    `${mock}
    async function runInline(){${bootstrap}}
    args.queryParameters={menu:"basic"}
    let index=0, corrupt=false
    const requests=[], saved=[], copied=[], opened=[]
    const Safari={open:url=>opened.push(url)}
    const Pasteboard={copyString:id=>copied.push(id)}
    const DocumentPicker={exportData:async(data,name)=>{ saved.push(name); return [name] }}
    const check=verifyCondition
    const state=()=>JSON.parse(files.get("/library/Cutz/state.json").toRawString())
    Request.prototype.load=async function(){
      requests.push(this.url)
      if(this.url.startsWith("${api}")) {
        const raw=this.url!=="${contents}modules"
        check(this.headers.Accept===(raw?"application/vnd.github.raw+json":"application/vnd.github+json"),"GitHub 요청 형식")
      }
      const body=versions[index][this.url]||coreURLs[this.url]
      check(!!body,"예상하지 않은 다운로드 "+this.url)
      this.response={statusCode:200}
      if(corrupt && this.url.endsWith("${next.asset}"))return Data.fromString("damaged")
      return Data.fromBase64String(body)
    }
    const refresh=()=>call(undefined,"업데이트","모듈 새로고침")
    ;(async()=>{
      await call(undefined,"둘러보기","입력 시험","받기")
      check(opened.length===1 && opened[0]==="${shortcutURL}" && !copied.length && !saved.length,"서명된 모듈 링크")
      check(!state().modules["test-text"] && state().shortcuts["test-text"].pending,"추가 승인 대기")
      await call(undefined,"내 단축어","입력 시험","추가 확인","확인",
        "둘러보기","설정 시험","받기","내 단축어","설정 시험","추가 확인")
      const before=state()
      check(before.modules["test-text"] && before.modules["test-value"],"두 모듈 설치")
      requests.length=0
      await refresh()
      check(requests.length===1 && state().generation===before.generation,"변경 없을 때 파일 재요청 없음")
      requests.length=0
      index=1
      await refresh()
      check(requests.length===3 && requests.filter(url=>url.includes("/git/blobs/")).length===2,"변경한 모듈만 확인")
      check(requests.every(url=>!url.includes("/releases/")&&!url.includes("/assets/")),"모듈 확인과 Release 분리")
      check(JSON.stringify(before.modules)===JSON.stringify(state().modules),"설치 승인 전 고정")
      check((await call(textRequest)).data.text.includes("하나"),"승인 전 오프라인 실행")
      requests.length=0
      corrupt=true
      await call(undefined,"업데이트","입력 시험 모듈 업데이트")
      check(JSON.stringify(before.modules)===JSON.stringify(state().modules),"손상 JS 거부")
      corrupt=false
      requests.length=0
      await call(undefined,"업데이트","입력 시험 모듈 업데이트")
      check(requests.length===1 && requests[0]==="${contents}assets/${next.asset}","단일 JS 다운로드")
      check((await call(textRequest)).data.text==="변경한 JS","승인한 모듈 실행")
      const updated=state()
      for(const field of ["manager","shortcuts","latestVerified"])
        check(JSON.stringify(before[field])===JSON.stringify(updated[field]),field+" 유지")
      check(JSON.stringify(before.modules["test-value"])===JSON.stringify(updated.modules["test-value"]),"다른 모듈 유지")
      check(saved.length===1 && copied.length===1 && copied[0]==="test-value" && opened.length===1,"단축어 재설치 없음")
      requests.length=0
      index=2
      await refresh()
      check(!!state().moduleIndex["test-basic"] && requests.length===3,"새 모듈 발견")
      const verified=state()
      for(const stale of [3,4,0]){
        index=stale
        const old=events.length
        await refresh()
        check(events.slice(old).some(e=>e.includes("작업을 완료하지 못했습니다")),"잘못된 목록 거절")
        check(state().generation===verified.generation,"같은 버전 변경, 잘못된 서명, 이전 버전 거절")
      }
      index=2
      requests.length=0
      await call(undefined,"설정","설치 상태 점검","확인","내 단축어","입력 시험","이전 버전 복원")
      check((await call(textRequest)).data.text.includes("하나") && !requests.length,"오프라인 복원")
      await call(undefined,"내 단축어","입력 시험","재설치","같은 버전 재설치")
      check(requests.length===1 && requests[0]==="${contents}assets/${item.asset}","승인된 이전 파일로 재설치")
      check((await call(textRequest)).ok,"재설치 실행")
    })()`,
    { coreURLs, versions, decodeBase64: (s: string) => Array.from(Buffer.from(s, "base64")) }
  )
})

