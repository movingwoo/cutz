import assert from "node:assert/strict"
import { test } from "node:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import { buildTarget } from "../scripts/build.ts"
import { catalogRow, signCatalog } from "../scripts/catalog.ts"
import { github } from "./delivery-bundle.ts"
import { assetPath, signedBytes, trust, writePackage } from "../scripts/pipeline.ts"
import { deliverPackage, listingFile } from "../scripts/delivery.ts"
import { moduleTarget, MANAGER } from "../src/contracts/package.ts"
import type { Admin } from "../src/contracts/manager.ts"
import { listingText, verifyListing } from "../src/manager/listing.ts"
import { Library, page } from "../src/manager/ui/library.ts"
import { defaults, filtered } from "../src/manager/ui/filter.ts"
import { remember } from "../src/packages/activate.ts"
import { transaction } from "../src/packages/state.ts"
import { putJson } from "../src/packages/io.ts"
import { device, fixture, key, pub } from "./support.ts"
import { sample, other } from "./fixtures/modules.ts"
import { exportedFiles, harness } from "./bundle.ts"

function listing(id: string, category: string, tags: string[]) {
  const signature = Array.from(signedBytes(Buffer.from(listingText(id, { category, tags })), key))
  return { id, category, tags, signature }
}

test("검색 분류를 별도로 서명하며 태그만 바뀌면 실행 파일과 발행 번호를 유지한다", async t => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-listing-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const target = join(dir, "cloud")
  const source = fixture()
  const descriptor = source.candidate.descriptor
  const product = {
    ...descriptor, code: source.code, inputs: [],
    listing: { category: "게임", tags: ["랜덤"] },
  }
  const p = trust(pub)
  const v1 = await writePackage(dir, key, product)
  await deliverPackage(dir, target, sample, p)
  product.listing.tags.push("추첨")
  const v2 = await writePackage(dir, key, product)
  assert.equal(v1.hash, v2.hash)
  await deliverPackage(dir, target, sample, p)
  const raw = JSON.parse((await listingFile(target, sample, p))!.toString())
  assert.deepEqual(raw.tags, ["랜덤", "추첨"])
  assert.throws(() => verifyListing(p, other.id, raw))
  assert.throws(() => verifyListing(p, sample.id, { ...raw, tags: ["변조"] }))
  assert.throws(() => listingText(sample.id, { category: "", tags: [] }))
})

test("모듈 100개 중 30개 연동. 검색·분류·상태·정렬에는 파일 접근이 없고 변경한 한 건만 다시 읽는다", () => {
  const d = device(), session = d.install(fixture(MANAGER))
  const admin = { platform: d.p, session, change: <T>(work: () => T) => work() } as Admin
  const cache = []
  for (let n = 0; n < 100; n++) {
    const target = moduleTarget("test-" + n)
    const item = fixture(target, 1, undefined, {
      name: n === 0 ? "Cutz 큰 주사위" : "Cutz 항목 " + n,
      description: n === 0 ? "운 시험" : "예시",
    })
    if (n < 30) d.install(item)
    else transaction(d.p, target, () => remember(d.p, target, item.candidate))
    cache.push({
      id: target.id, hash: item.candidate.hash,
      listing: n === 0 ? listing(target.id, "게임", ["랜덤", "Dice"]) : undefined,
    })
  }
  putJson(d.p, "catalog/modules.json", cache)
  d.reads.length = 0
  const updates = new Library(admin, "업데이트")
  assert.ok(!d.reads.some(path => path.endsWith("/index.js")))
  assert.equal(updates.items.size, 30)
  assert.ok(!d.reads.some(path => path.includes("test-99/")))
  const library = new Library(admin, "단축어")
  assert.ok(!d.reads.some(path => path.endsWith("/index.js")))
  d.reads.length = 0
  const all = filtered(library, defaults())
  assert.deepEqual([all.rows.length, all.rows[0].stage, all.rows.at(-1)?.stage], [100, "연동", "미설치"])
  assert.deepEqual(all.categories, ["게임", "기타"])
  for (const query of ["큰주 사위".normalize("NFD"), "DICE", "운시험", "랜덤"]) {
    const { rows } = filtered(library, { query, category: "게임", stage: "연동", byName: true })
    assert.deepEqual(rows.map(item => item.id), ["test-0"])
  }
  assert.equal(filtered(library, { ...defaults(), category: "게임", stage: "미설치" }).rows.length, 0)
  assert.equal(d.reads.length, 0)
  library.reload("test-0")
  assert.equal(d.reads.filter(path => path.endsWith("/index.js")).length, 1)
  assert.ok(!d.reads.some(path => path.includes("test-1/")))
})

test("UITable에서 검색, 조건 초기화, 작업 취소, 개별 갱신과 Manager 일괄 승인", async t => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-table-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await buildTarget("host", key, dir)
  const { descriptor } = await buildTarget("manager", key, dir)
  const nextManager = fixture(MANAGER, descriptor.revision + 1, undefined, descriptor.manifest)
  const initial = await exportedFiles(dir, [])
  const patch: Record<string,string> = {}
  for (const [t, category, tags] of [[sample, "게임", ["랜덤"]], [other, "도구", ["시간"]]] as const) {
    const data = listing(t.id, category, [...tags])
    initial["modules/" + t.id + "/listing.json"] = Buffer.from(JSON.stringify(data)).toString("base64")
    Object.assign(initial, files(fixture(t)))
    const next = t === other ? fixture(t, 2, undefined, { version: "0.0.2" }) : fixture(t, 2)
    Object.assign(patch, files(next))
  }
  function files(item: ReturnType<typeof fixture>) {
    const base = item.t.kind === "manager" ? "manager/" : "modules/" + item.t.id + "/"
    return {
      [base + "descriptor.json"]: Buffer.from(item.candidate.bytes).toString("base64"),
      [base + "descriptor.sig"]: Buffer.from(item.candidate.signature).toString("base64"),
      [assetPath(item.candidate.descriptor)]: Buffer.from(item.code).toString("base64"),
    }
  }
  const script = (await harness(dir)) + `
  ;(async()=>{
    seed(initial)
    const [a,b]=items.map(item=>({...item,title:expectedListName(item.name)}))
    let empty=false
    installTable(async t=>{
      checked(t.visible.some(r=>r.cells[0].title==="목록이 비어 있습니다."),"빈 목록 표시")
      const once=t.find("목록 새로고침")
      const first=once.onTap()
      once.onTap()
      await first
      checked(t.visible.filter(r=>r.onSelect).length===2,"표 새로고침")
      empty=true
    })
    await manage("단축어")
    checked(empty,"새로고침 후 표 유지")
    installTable(async()=>{throw Error("표 표시 실패")})
    await manage("단축어",a.title+" · 미설치","단축어 없이 연동")
    checked(events.includes(a.name+" · 미설치"),"기본 메뉴 상세 제목에 원본 이름 유지")
    checked(files.has(root+"modules/"+a.id+"/state.json"),"표 오류 시 기본 메뉴 사용")
    let steps=0
    const errors=[]
    const simulate=run=>installTable(async t=>{
      try{await run(t)}catch(e){errors.push(e);throw e}
    })
    const titles=t=>t.visible.map(r=>r.cells[0].title)
    const rows=t=>t.visible.filter(r=>r.onSelect).map(r=>r.cells[0].title)
    simulate(async t=>{
      if(steps++===0){
        checked(rows(t).length===2,"통합 목록")
        checked(rows(t).includes(a.title)&&rows(t).includes(b.title),"단축어 목록에서만 접두어 생략")
        const cell=t.visible.find(r=>r.cells[0].title===a.title).cells[0]
        checked(cell.subtitle===a.description,"단축어 이름 아래에는 소개글만 표시")
        checked(cell.subtitleFont?.style==="footnote","소개글은 작은 글씨로 표시")
        const readsBefore=reads.length
        menu.push("미설치")
        await t.edit("상태")
        checked(rows(t).join()===b.title,"상태 필터")
        menu.push("게임")
        await t.edit("분류")
        checked(titles(t).includes("일치하는 단축어가 없습니다."),"조건 조합")
        await t.edit("초기화")
        menu.push("가나다순")
        await t.edit("정렬")
        checked(rows(t)[0]===b.title,"가나다순")
        for(const query of [a.name,a.title]){
          answers.push([query])
          await t.edit("검색")
          checked(rows(t).join()===a.title,"전체 이름과 표시 이름으로 검색")
        }
        answers.push(["랜덤"])
        await t.edit("검색")
        checked(rows(t).join()===a.title&&reads.length===readsBefore,"이름과 태그 검색은 메모리만 사용")
        menu.push(-1)
        const row=t.select(a.title)
        row.onSelect()
        checked(t.dismissed,"상세 열기")
      }else if(steps===2){
        checked(events.includes(a.name+" · 연동"),"표에서 연 상세 제목에 원본 이름 유지")
        checked(rows(t).join()===a.title&&t.find("초기화"),"취소 후 검색어 유지")
        await t.edit("초기화")
        menu.push("단축어 없이 연동")
        t.select(b.title)
      }else{
        checked(t.visible.find(r=>r.cells[0].title===b.title).cells[1].title==="연동","연동 상태 반영")
      }
    })
    await manage("단축어")
    if(errors.length)throw errors[0]
    checked(steps===3,"세 번의 표 표시")
    const before=snapshot(a.id), mgr=snapshot("manager")
    seed(patch)
    steps=0
    simulate(async t=>{
      const step=steps++
      if(step===0){
        checked(!rows(t).length,"확인 전 빈 목록")
        await t.edit("업데이트 확인")
        checked(rows(t).length===2&&t.find("모두 업데이트"),"새 목록 즉시 표시")
        checked(t.visible.find(r=>r.cells[0].title===a.title).cells[0].subtitle===a.version,"같은 버전은 한 번만 표시")
        checked(t.visible.find(r=>r.cells[0].title===b.title).cells[0].subtitle===b.version+" → 0.0.2","변경 전후 버전 표시")
        decisions.push(-1)
        t.select(a.title)
      }else if(step===1){
        checked(rows(t).length===2&&snapshot(a.id)===before,"취소 후 그대로")
        t.select(a.title)
      }else if(step===2){
        checked(rows(t).join()===b.title&&!t.find("모두 업데이트")&&snapshot(a.id)!==before,"개별 항목만 제거")
        t.select(b.title)
      }else{
        checked(!rows(t).length&&titles(t).includes("최신 버전입니다."),"전체 갱신 완료")
        const signature=remote+"manager/descriptor.sig"
        const saved=files.get(signature)
        files.set(signature,Data.fromBytes([]))
        await t.edit("업데이트 확인")
        checked(titles(t).includes("업데이트 확인 실패")&&!titles(t).includes("최신 버전입니다."),"조회 실패 구분")
        files.set(signature,saved)
      }
    })
    await manage("업데이트")
    if(errors.length)throw errors[0]
    checked(steps===4&&snapshot("manager")===mgr,"네 번의 표 표시")
    seed(batch)
    steps=0
    simulate(async t=>{
      await t.edit("업데이트 확인")
      checked(rows(t).join("|")===a.title+"|Manager","업데이트 목록은 접두어 없이 Manager가 마지막")
      checked(t.visible.find(r=>r.cells[0].title==="Manager").cells[0].subtitle===managerVersion,"Manager도 버전만 표시")
      if(steps++===0)decisions.push(-1)
      t.tap("모두 업데이트")
    })
    await manage("업데이트")
    if(errors.length)throw errors[0]
    checked(steps===2&&snapshot("manager")!==mgr&&events.at(-1).startsWith("업데이트 완료 "),"일괄 승인 거절 후 재시도 및 즉시 종료")
    return true
  })()`
  assert.ok(await runInNewContext(script, {
    decodeBase64: (s: string) => Buffer.from(s, "base64"),
    initial, patch, managerVersion: descriptor.manifest.version,
    batch: { ...files(fixture(sample, 3)), ...files(nextManager) },
    items: [sample, other].map(t => fixture(t).candidate.descriptor.manifest),
  }))
})

test("페이지 경계와 마지막 업데이트 적용 후 이전 페이지 복귀", () => {
  const entries = Array.from({ length: 41 }, (_, i) => i)
  assert.equal(page([], 0).range, "")
  assert.equal(page(entries.slice(0, 40), 0).next, undefined)
  assert.deepEqual(page(entries, 40).rows, [40])
  assert.equal(page(entries.slice(0, 40), 40).start, 0)
})

test("85개 단축어를 표와 기본 메뉴에서 40개씩 표시하고 전체 검색과 취소 후 위치를 유지한다", async t => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-pages-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const repo = "example/cutz"
  await buildTarget("host", key, dir, repo)
  await buildTarget("manager", key, dir)
  const payload = await exportedFiles(dir, [])
  const entries = Array.from({ length: 85 }, (_, n) => {
    const f = fixture(moduleTarget("test-" + String(n).padStart(3, "0")))
    payload[assetPath(f.candidate.descriptor)] = Buffer.from(f.code).toString("base64")
    const row = catalogRow(f.candidate)
    if (n === 84) row.listing = { category: "특별", tags: ["마지막"] }
    return row
  })
  payload["catalog.json"] = Buffer.from(JSON.stringify(signCatalog(entries, key))).toString("base64")
  const script = (await harness(dir)) + github + `
  ;(async()=>{
    await manage()
    requests.length=0
    await manage("단축어","목록 새로고침")
    checked(requests.length===2,"모듈 수와 무관한 요청 수")
    const rows=t=>t.visible.filter(r=>r.onSelect).map(r=>r.cells[0].title)
    let step=0, error
    installTable(async t=>{
      try {
        if(step++===0){
          checked(rows(t).length===40&&!t.find("이전")&&t.find("더 보기"),"첫 목록")
          const before=reads.length
          await t.edit("더 보기")
          checked(rows(t)[0]==="test-040"&&t.find("이전"),"두 번째 목록")
          await t.edit("더 보기")
          checked(rows(t).length===5&&!t.find("더 보기"),"마지막 목록")
          await t.edit("이전")
          answers.push(null)
          await t.edit("검색")
          checked(rows(t)[0]==="test-040","검색 취소 시 위치 유지")
          checked(reads.length===before,"페이지 이동 중 파일 읽기 없음")
          menu.push(-1)
          t.select("test-042")
        }else{
          checked(rows(t)[0]==="test-040","상세 취소 후 위치 유지")
          answers.push(["마지막"])
          await t.edit("검색")
          checked(rows(t).join()==="test-084"&&!t.find("이전")&&!t.find("더 보기"),"모든 페이지 검색")
          await t.edit("초기화")
          checked(rows(t)[0]==="test-000","검색 초기화 후 첫 목록")
          await t.edit("더 보기")
          menu.push("특별")
          await t.edit("분류")
          checked(rows(t).join()==="test-084","전체 분류 필터")
        }
      } catch(e){error=e}
    })
    await manage("단축어")
    if(error)throw error
    checked(step===2,"표 유지")
    delete globalThis.UITable
    delete globalThis.UITableRow
    await manage("단축어","더 보기","이전","더 보기","더 보기","test-084 · 미설치","단축어 없이 연동")
    checked((await call(request("test-084",{}))).ok,"기본 메뉴 마지막 페이지에서 연동")
    return true
  })()`
  assert.ok(await runInNewContext(script, { repo, payload, decodeBase64: (s: string) => Buffer.from(s, "base64") }))
})
