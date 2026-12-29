import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { isId } from "../src/core/validation.ts"
import { json } from "./pipeline.ts"

const id = process.argv[2]
if (!isId(id) || ["manager", "cutz-module", "cutz-inventory", "cutz-manager"].includes(id))
  throw Error("영문 소문자로 시작하는 모듈 ID를 지정하세요.")
const dir = join("src/automations", id)
await mkdir(dir)
const files = {
  "manifest.json": json({
    id,
    name: id,
    description: id,
    version: "0.1.0",
    minManager: "0.1.0",
    api: 1,
    input: "none",
    permissions: [],
    requiredApps: [],
    networkHosts: [],
  }),
  "index.ts": 'export function run() {\n  return { text: "완료" }\n}\n',
  "index.test.ts":
    'import { test } from "node:test"\nimport assert from "node:assert/strict"\nimport { run } from "./index.ts"\n\ntest("기본 실행", () => {\n  assert.deepEqual(run(), { text: "완료" })\n})\n',
  "README.md": `# ${id}\n\nCutz Manager에서 받은 단축어의 가져오기 질문에 모듈 ID \`${id}\`를 입력하고 추가를 확인한다. iPhone·iPad의 Cutz와 Scriptable이 필요하다. 별도 권한, 네트워크, 트리거, 저장 데이터는 없다.\n`,
}
for (const [name, content] of Object.entries(files)) await writeFile(join(dir, name), content, { flag: "wx" })
console.log(dir)
