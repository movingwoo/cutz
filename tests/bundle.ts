import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { assetPath, localDir, ids, readJSON } from "../scripts/pipeline.ts"

export async function exportedFiles(dir: string, list: string[], manager = true) {
  const payload: Record<string, string> = {}
  for (const base of [...(manager ? ["manager"] : []), ...list.map((id) => "modules/" + id)]) {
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
    await manage("탭 화면")
    checked(events.some(e=>e.includes("기본 메뉴")),"탭 실패 시 기본 메뉴")
  `
  for (const id of selected) {
    const base = join("src/automations", id)
    if ((await readdir(base)).includes("scenario.js")) {
      js += "\nawait (async()=>{\n" + (await readFile(join(base, "scenario.js"), "utf8")) + "\n})()\n"
    }
  }
  return (await harness(dir)) + "\nasync function scenario(){\n" + js + '\nreturn "OK" }\n'
}
