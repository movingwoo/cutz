import { mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { isId } from "../src/core/validation.ts"
import { json } from "./pipeline.ts"
import { moduleNamePrefix, validateModuleName } from "./shortcuts.ts"

const id = process.argv[2]
if (!isId(id) || ["manager", "cutz-module", "cutz-inventory", "cutz-manager"].includes(id))
  throw Error("영문 소문자로 시작하는 모듈 ID를 지정하세요.")
const dir = join("src/automations", id)
const name = moduleNamePrefix + id
validateModuleName(name)
await mkdir(dir)
const files = {
  "manifest.json": json({
    id,
    name,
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
  "README.md": `# ${name}\n\nCutz Manager에서 **받기**를 누르고 iCloud에서 단축어를 추가합니다. **내 단축어**에서 **추가 확인**을 누른 뒤 모듈 설치를 승인합니다. 이미 기기에 추가했다면 **기존 단축어 연결**을 선택합니다.\n`,
}
for (const [name, content] of Object.entries(files)) await writeFile(join(dir, name), content, { flag: "wx" })
console.log(dir)
