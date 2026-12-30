import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { isId } from "../src/packages/format.ts"
import { json } from "./pipeline.ts"
import { moduleNamePrefix, validateModuleName } from "./shortcuts.ts"

const id = process.argv[2]
if (!isId(id)) throw Error("영문 소문자로 시작하는 모듈 ID를 지정하세요.")
const dir = join("src/automations", id)
const name = moduleNamePrefix + id
validateModuleName(name)
await mkdir(dir)
const files = {
  "manifest.json": json({
    kind: "module",
    id,
    name,
    description: id,
    category: "기타",
    tags: [],
    version: "0.0.1",
    hostApi: 2,
    requiredApps: [],
    permissions: [],
    networkHosts: [],
    changes: "첫 버전입니다.",
  }),
  "index.ts": `import { defineModule } from "../../sdk/define-module.ts"
import { interactive } from "./ui.ts"

export default defineModule<Record<string, never>, {text:string}>({
  validate: raw => Object.keys(raw).length ? {ok:false} : {ok:true,value:{}},
  run: () => ({text:"완료"}),
  interactive,
})
`,
  "ui.ts": `import type { InteractiveContext, InteractiveExit } from "../../contracts/module.ts"
import { confirm,show } from "../../sdk/ui/dialogs.ts"

export async function interactive(ctx:InteractiveContext<{text:string}>):Promise<InteractiveExit> {
  if (!await confirm("${name}","실행할까요?","실행")) return {kind:"cancelled"}
  const result = await ctx.execute({},{kind:"submit",sequence:1})
  if (!result.ok) return {kind:"failed",error:result.error}
  await show("${name}",result.data.text)
  return {kind:"done"}
}
`,
  "index.test.ts": `import {test} from "node:test"
import assert from "node:assert/strict"
import spec from "./index.ts"

test("기본 실행",async()=>{
  assert.ok(spec.validate({}).ok)
  assert.deepEqual(await spec.run({},{id:"${id}",settings:{},random:Math.random}),{text:"완료"})
})
`,
  "README.md": `# ${name}

Manager의 **단축어**에서 **목록 새로고침**을 누르고 이 모듈의 **단축어 없이 연동**을 승인하세요. 사전 호출 예시입니다.

    {"schema":2,"op":"run","id":"${id}","input":{}}
`,
}
for (const [file, content] of Object.entries(files)) await writeFile(join(dir, file), content, { flag: "wx" })
console.log(dir)
