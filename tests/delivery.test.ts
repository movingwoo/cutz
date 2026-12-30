import { test } from "node:test"
import assert from "node:assert/strict"
import { cp, mkdir, mkdtemp, readFile, readdir, rm } from "node:fs/promises"
import { execFileSync } from "node:child_process"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { runInNewContext } from "node:vm"
import { deliverPackage } from "../scripts/delivery.ts"
import { buildArgs, buildTarget } from "../scripts/build.ts"
import { catalogRow, signCatalog } from "../scripts/catalog.ts"
import { github, distributionScenario } from "./delivery-bundle.ts"
import { assetPath, readJSON, readPackage, trust } from "../scripts/pipeline.ts"
import { githubRepository } from "../src/host/installer.ts"
import { MANAGER } from "../src/contracts/package.ts"
import { pathFor } from "../src/packages/format.ts"
import { sample, other } from "./fixtures/modules.ts"
import { fixture, key, pub } from "./support.ts"
import { harness, exportedFiles } from "./bundle.ts"

const dec = (s: string) => Buffer.from(s, "base64")
test("서명한 Manager의 설치 코드로 게시용 Core 설치, iCloud 받기·연동, 오프라인 재시작", async () => {
  assert.equal(await runInNewContext((await distributionScenario()) + "\nscenario()", { decodeBase64: dec }), "OK")
})

function filesFor(f: ReturnType<typeof fixture>) {
  const root = pathFor(f.t)
  return {
    [root + "descriptor.json"]: Buffer.from(f.candidate.bytes).toString("base64"),
    [root + "descriptor.sig"]: Buffer.from(f.candidate.signature).toString("base64"),
    [assetPath(f.candidate.descriptor)]: Buffer.from(f.code).toString("base64"),
  }
}
test("업데이트 확인 직후 최신 상태나 새 목록을 표시하고 모두 업데이트의 승인과 종료를 유지한다", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-updates-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await buildTarget("host", key, dir)
  const { descriptor } = await buildTarget("manager", key, dir)
  const nextManager = fixture(MANAGER, descriptor.revision + 1, undefined, descriptor.manifest)
  const first = fixture(sample)
  const source =
    (await harness(dir)) +
    `
  ;(async()=>{
    seed(initial)
    await setup([item])
    const before=snapshot(item.id), manager=snapshot("manager")
    const sheets=[]
    const sheet=Alert.prototype.presentSheet
    Alert.prototype.presentSheet=function(){
      sheets.push(this.actions)
      return sheet.call(this)
    }
    await manage("업데이트","업데이트 확인")
    checked(events.at(-2)==="업데이트 최신 버전입니다.","업데이트 없음")
    const lock=root+"modules/"+item.id+"/state.lock"
    files.set(lock,Data.fromString("busy"))
    await manage("업데이트","업데이트 확인")
    checked(events.at(-2).includes("설치 상태를 확인할 수 없습니다"),"상태 미확인 시 최신으로 표시하지 않음")
    files.delete(lock)
    const signature=remote+"manager/descriptor.sig"
    files.set(signature,Data.fromBytes([]))
    await manage("업데이트","업데이트 확인")
    checked(events.at(-2).startsWith("업데이트 확인 실패"),"Manager 서명 오류 구분")
    seed(patch)
    const start=events.length
    await manage("업데이트","업데이트 확인")
    checked(events.slice(start).join("|")==="Cutz Manager|업데이트|업데이트|Cutz Manager","안내창 없이 결과를 표시하고 취소")
    checked(sheets.at(-2).join("|")==="모두 업데이트|"+expectedListName(item.name)+" 업데이트|Manager 업데이트","갱신된 목록에 접두어 없이 표시")
    decisions.push(-1)
    await manage("업데이트","업데이트 확인","모두 업데이트")
    checked(snapshot(item.id)===before && snapshot("manager")===manager,"첫 승인 거절 시 전체 중단")
    await manage("업데이트","업데이트 확인","모두 업데이트")
    checked(snapshot(item.id)!==before && snapshot("manager")!==manager,"모듈과 Manager 갱신")
    checked(events.at(-1).startsWith("업데이트 완료 "),"Manager 교체 후 기존 메뉴 종료")
    return true
  })()`
  assert.ok(
    await runInNewContext(source, {
      decodeBase64: dec,
      initial: { ...(await exportedFiles(dir, [])), ...filesFor(first) },
      item: first.candidate.descriptor.manifest,
      patch: { ...filesFor(fixture(sample, 2)), ...filesFor(nextManager) },
    }),
  )
})
test("표와 기본 메뉴는 검증에 실패한 대상을 알리고 다른 쪽만 승인 후 받는다", async t => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-manager-update-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await buildTarget("host", key, dir, githubRepository)
  const { descriptor } = await buildTarget("manager", key, dir)
  const manager = fixture(MANAGER, descriptor.revision + 1, undefined, descriptor.manifest)
  const first = fixture(sample)
  const second = fixture(sample, 2)
  const catalog = (item: typeof first) =>
    Buffer.from(JSON.stringify(signCatalog([catalogRow(item.candidate)], key))).toString("base64")
  const initial = { ...(await exportedFiles(dir, [])), ...filesFor(first), "catalog.json": catalog(first) }
  const source = (await harness(dir)) + github + `
  ;(async()=>{
    await setup([item])
    const cache=files.get(root+"catalog/signed.json").toRawString()
    const installed=snapshot(item.id), before=snapshot("manager")
    const title=expectedListName(target.name)
    Object.assign(payload,patch)
    requests.length=0
    let warning, selected=false
    installTable(async table=>{
      if(selected)return
      await table.edit("업데이트 확인")
      const rows=table.visible.filter(row=>row.onSelect)
      if(rows.length!==1 || table.find("모두 업데이트"))return
      warning=table.visible.find(row=>row.cells[0].title==="일부 업데이트 확인 실패")?.cells[0].subtitle
      decisions.push(-1)
      table.select(title)
      selected=true
    })
    await manage("업데이트")
    checked(selected && warning?.includes(failed),"표에 실패한 대상과 검증된 업데이트 표시")
    checked(snapshot("manager")===before && snapshot(item.id)===installed,"승인 거절 시 설치본 유지")
    checked(!requests.some(u=>u.includes("/assets/")),"승인 전 JS 다운로드 금지")
    delete globalThis.UITable
    const sheet=Alert.prototype.presentSheet
    let detail
    Alert.prototype.presentSheet=function(){
      if(this.actions.length===1 && this.actions[0]===title+" 업데이트")detail=this.message
      return sheet.call(this)
    }
    await manage("업데이트","업데이트 확인",title+" 업데이트")
    checked(detail===warning,"기본 메뉴에도 같은 실패 원인과 선택지 표시")
    checked(requests.filter(u=>u.includes("/assets/")).length===1,"승인 후 JS 한 건만 받기")
    const saved=files.get(root+"catalog/signed.json").toRawString()
    if(target.id==="manager"){
      checked(snapshot("manager")!==before && snapshot(item.id)===installed,"Manager만 갱신")
      checked(saved===cache,"마지막 정상 목록 보존")
    }else{
      checked(snapshot("manager")===before && snapshot(item.id)!==installed,"모듈만 갱신")
      checked(saved!==cache,"새 정상 목록 반영")
    }
    offline=true
    checked((await call(request(item.id,{}))).ok,"모듈 오프라인 실행")
    return true
  })()`
  const patch = { ...filesFor(manager), ...filesFor(second), "catalog.json": catalog(second) }
  const badCatalog = { ...signCatalog([catalogRow(second.candidate)], key), signature: Array(64).fill(0) }
  for (const [target, failed, invalid] of [
    [manager, "모듈 목록", { "catalog.json": Buffer.from(JSON.stringify(badCatalog)).toString("base64") }],
    [second, "Manager", { "manager/descriptor.sig": Buffer.alloc(64).toString("base64") }],
  ] as const) {
    assert.ok(await runInNewContext(source, {
      decodeBase64: dec, repo: githubRepository, item: first.candidate.descriptor.manifest,
      target: target.candidate.descriptor.manifest, failed, payload: { ...initial }, patch: { ...patch, ...invalid },
    }))
  }
})

test("GitHub 설치 후 iCloud 동기화 한 건만 승인하고 복원한다. 같은 번호의 다른 서명본은 거부한다", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-cloud-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await buildTarget("host", key, dir, githubRepository)
  await buildTarget("manager", key, dir)
  const a = fixture(sample),
    b = fixture(sample, 2),
    c = fixture(other)
  const update = fixture(sample, 3)
  const conflict = fixture(sample, 2, undefined, { description: "충돌" })
  const index = (item: typeof a) => ({
    "catalog.json": Buffer.from(JSON.stringify(signCatalog([item, c].map(f => catalogRow(f.candidate)), key))).toString("base64"),
  })
  const payload = { ...(await exportedFiles(dir, [])), ...index(a), ...filesFor(a), ...filesFor(c) }
  const code =
    (await harness(dir)) +
    github +
    `
  ;(async()=>{
    await setup(items)
    const {id}=items[0], name=expectedListName(items[0].name)
    const prev=snapshot(id), second=snapshot(items[1].id), mgr=snapshot("manager")
    const ref=()=>JSON.parse(files.get(root+"modules/"+id+"/state.json").toRawString()).current
    const installed=ref().installId
    seed(patch)
    const assets=()=>requests.filter(u=>u.includes("/assets/")).length
    const count=assets()
    await manage("업데이트","업데이트 확인")
    checked(snapshot(id)===prev && assets()===count,"승인 대기")
    decisions.push(-1)
    await manage("업데이트",name+" 업데이트")
    checked(snapshot(id)===prev,"승인 거절")
    await manage("업데이트",name+" 업데이트")
    checked(ref().sha256===hash && assets()===count && opened.length===0,"로컬 JS 한 개만 갱신")
    seed(conflict)
    const cache=files.get(root+"catalog/signed.json").toRawString()
    await manage("단축어","목록 새로고침")
    checked(events.some(e=>e.startsWith("작업을 완료하지 못했습니다")),"같은 발행 번호 충돌")
    checked(cache===files.get(root+"catalog/signed.json").toRawString(),"서명된 캐시 보존")
    offline=true
    const start=events.length
    await manage("업데이트","업데이트 확인")
    const failure=events.slice(start)
    checked(failure.some(e=>e.startsWith("업데이트 확인 실패"))&&!failure.some(e=>e.includes("최신 버전입니다.")),"조회 실패 구분")
    await manage("단축어",name+" · 연동","이전 버전 복원")
    checked(ref().installId===installed && snapshot("manager")===mgr && snapshot(items[1].id)===second,"기존 설치본 유지")
    checked((await call(request(id,{}))).ok,"오프라인 사전")
    offline=false
    seed(patch)
    sha="4".repeat(40)
    Object.assign(payload,upstream)
    const commits=()=>requests.filter(u=>u.endsWith("/commits/main")).length
    const checks=commits()
    decisions.push(-1)
    await manage("업데이트","업데이트 확인",name+" 업데이트")
    checked(ref().installId===installed && assets()===count && commits()===checks+1,"한 번 조회하고 승인 전 JS 다운로드 금지")
    await manage("업데이트","업데이트 확인",name+" 업데이트")
    checked(ref().sha256===upstreamHash && assets()===count+1 && opened.length===0,"GitHub에서 새 JS만 받기")
    checked(snapshot("manager")===mgr && snapshot(items[1].id)===second,"다른 설치본 보존")
    return true
  })()`
  assert.ok(
    await runInNewContext(code, {
      decodeBase64: dec,
      repo: githubRepository,
      items: [a, c].map((x) => x.candidate.descriptor.manifest),
      payload,
      patch: filesFor(b),
      conflict: filesFor(conflict),
      upstream: { ...index(update), ...filesFor(update) },
      upstreamHash: update.candidate.descriptor.sha256,
      hash: b.candidate.descriptor.sha256,
    }),
  )
})

test("게시 및 동기화 복사 시 같은 파일은 재사용하고 하향 복사와 Core 직접 교체를 차단한다", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-copy-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const from = join(dir, "local"),
    to = join(dir, "cloud"),
    p = trust(pub)
  const first = await buildTarget("manager", key, from)
  await deliverPackage(from, to, MANAGER, p)
  await deliverPackage(from, to, MANAGER, p)
  assert.equal((await readPackage(to, MANAGER, p)).hash, first.hash)
  const { compileBase, writePackage } = await import("../scripts/pipeline.ts")
  const product = await compileBase("manager", pub)
  await writePackage(to, key, { ...product, code: Buffer.concat([product.code, Buffer.from("\n")]) })
  await assert.rejects(deliverPackage(from, to, MANAGER, p))
  await assert.rejects(deliverPackage(from, to, { kind: "host", id: "host" }, p))
  assert.deepEqual(buildArgs([sample.id, "--github"]), { id: sample.id, github: true })
  assert.throws(() => buildArgs([sample.id, other.id]))
  assert.throws(() => buildArgs(["--anything"]))
})

test("CUTZ_SYNC_DIR을 임시 문서 폴더로 지정하면 선택한 ID만 복사한다", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-documents-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const docs = join(dir, "mock-documents")
  const modules = join(dir, "src/automations")
  await mkdir(modules, { recursive: true })
  await cp("src/sdk", join(dir, "src/sdk"), { recursive: true })
  const invoke = (script: string, args: string[]) =>
    execFileSync(process.execPath, [resolve("scripts", script), ...args], {
      cwd: dir,
      env: { ...process.env, CI: "true", CUTZ_SYNC_DIR: docs },
      stdio: "pipe",
    })
  for (const item of [sample, other]) invoke("create.ts", [item.id])
  assert.ok(!(await readdir(join(modules, sample.id))).includes("ui.ts"))
  invoke("modules.ts", [sample.id])
  assert.ok((await readJSON(join(dir, "dist/graphs", sample.id + ".json"))).includes("src/sdk/default.ts"))
  const folder = join(docs, "CutzPackages")
  assert.deepEqual((await readdir(folder)).sort(), ["assets", "modules"])
  assert.deepEqual(await readdir(join(folder, "modules")), [sample.id])
  const desc = await readJSON(join(folder, "modules", sample.id, "descriptor.json"))
  for (const path of [
    assetPath(desc),
    "modules/" + sample.id + "/descriptor.json",
    "modules/" + sample.id + "/descriptor.sig",
  ]) {
    assert.deepEqual(
      await readFile(join(folder, path)),
      await readFile(join(dir, "dist/CutzPackages", path)),
    )
  }
  assert.throws(() => invoke("modules.ts", [sample.id, "--github"]))
})
