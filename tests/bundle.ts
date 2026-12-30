import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { assetPath, localDir, ids, readJSON } from "../scripts/pipeline.ts"

export async function exportedFiles(dir: string, list: string[], manager = true) {
  const payload: Record<string, string> = {}
  for (const base of [...(manager ? ["manager"] : []), ...list.map((id) => "modules/" + id)]) {
    const listing = base + "/listing.json"
    if (existsSync(join(dir, listing))) payload[listing] = await readFile(join(dir, listing), "base64")
    const d = await readJSON(join(dir, base, "descriptor.json"))
    for (const file of [base + "/descriptor.json", base + "/descriptor.sig", assetPath(d)])
      payload[file] = await readFile(join(dir, file), "base64")
  }
  return payload
}
export async function harness(dir = localDir) {
  const mock = await readFile("tests/fixtures/scriptable.js", "utf8")
  const code = await readFile(join(dir, "host/Cutz.js"), "utf8")
  return mock + "\nasync function runInline(){\n" + code + "\n}\n"
}
export async function scenarios(dir = localDir, list?: string[]) {
  const selected = list ?? (await ids())
  const items = await Promise.all(
    selected.map(async (id) => (await readJSON(join(dir, "modules", id, "descriptor.json"))).manifest),
  )
  let js = `seed(${JSON.stringify(await exportedFiles(dir, selected))})
    const items = ${JSON.stringify(items)}
    await setup(items)
    checked((await call("module")).error.code==="INVALID_INPUT","이전 입력 거부")
    checked((await call({schema:1,op:"run",id:"sample",input:{}})).error.code==="INVALID_INPUT","이전 사전 거부")
    await manage("업데이트","업데이트 확인")
    checked(events.includes("업데이트 최신 버전입니다."),"설치 직후 최신 상태 표시")
    let viewed=0
    installTable(async table=>{
      if(table.find("업데이트 확인")){
        await table.edit("업데이트 확인")
        checked(table.visible.some(r=>r.cells[0].title==="최신 버전입니다."),"표에서 최신 버전 안내")
      }else{
        checked(!!table.find("목록 새로고침"),"단축어 표")
        const cells=new Map()
        await table.visitPages(rows=>{
          for(const row of rows){
            const cell=row.cells[0]
            checked(!cells.has(cell.title),"목록에 중복된 항목 "+cell.title)
            cells.set(cell.title,cell)
          }
        })
        checked(cells.size===items.length,"전체 페이지 항목 수")
        for(const item of items){
          const title=expectedListName(item.name)
          const cell=cells.get(title)
          checked(cell?.subtitle===item.description,"분류나 태그 없이 소개글만 표시 "+item.id)
        }
        if(items.length){
          answers.push([items[0].name])
          await table.edit("검색")
          const title=expectedListName(items[0].name)
          checked(table.visible.some(r=>r.cells[0].title===title&&r.cells[1].title==="연동"),"검색 결과")
          await table.edit("초기화")
        }
      }
      viewed++
    })
    await manage("단축어")
    await manage("업데이트")
    checked(viewed===2,"두 표가 WebView 없이 열림")
    delete globalThis.UITable
    delete globalThis.UITableRow
    await manage("설정")
    checked(screens.length===0,"관리 메뉴에서 WebView를 열지 않음")
  `
  for (const id of selected) {
    const base = join("src/automations", id)
    if (existsSync(join(base, "scenario.js"))) {
      js += "\nawait (async()=>{\n" + (await readFile(join(base, "scenario.js"), "utf8")) + "\n})()\n"
    }
  }
  return (await harness(dir)) + "\nasync function scenario(){\n" + js + '\nreturn "OK" }\n'
}
