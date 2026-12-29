import type { KeyObject } from "node:crypto"
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { writeDev } from "../../scripts/build.ts"
import { temporaryKey } from "../../scripts/pipeline.ts"

// 테스트마다 임시 위치에서 입력, 설정, 기본 실행 경로를 검증한다. 실제 모듈 목록을 읽거나 바꾸지 않는다.
export async function testSources(base: string, revision = 2) {
  const root = join(base, "fixtures-" + revision)
  async function stub(id: string, name: string, fields: object, result: string) {
    const dir = join(root, id)
    await mkdir(dir, { recursive: true })
    const manifest = {
      id, name, description: name, version: "0.1.0", minManager: "0.1.0", api: 1,
      permissions: [], requiredApps: [], networkHosts: [], ...fields,
    }
    await writeFile(join(dir, "manifest.json"), JSON.stringify(manifest))
    await writeFile(join(dir, "index.ts"), `export function run(input, ctx) { return ${result} }`)
    await writeFile(join(dir, "README.md"), name)
    await writeFile(join(dir, "index.test.ts"), "")
  }
  await stub("test-text", "입력 시험", { input: "text", launch: "copy-text" },
    revision === 1 ? '{text: "v1 " + input.text}' : "{text: input.text}")
  const range = { type: "number", min: 0, max: 100 }
  await stub("test-value", "설정 시험", {
    input: "dictionary", launch: "battery-notification",
    inputFields: [{ ...range, key: "batteryPercent", label: "입력" }],
    settingsFields: [{ ...range, key: "limit", label: "기준", default: 80 }],
  }, '{notify: input.batteryPercent >= ctx.settings.limit, message: input.batteryPercent + "%"}')
  await stub("test-basic", "기본 시험", { input: "text" }, '{text: "기본 응답"}')
  return root
}

export async function writeTestDev(base: string, key: KeyObject) {
  return writeDev(base, key, await testSources(base))
}

export async function testBundle() {
  const base = await mkdtemp(join(tmpdir(), "cutz-bundle-"))
  try {
    await writeTestDev(base, temporaryKey())
    return await readFile(join(base, "standalone.js"), "utf8")
  } finally {
    await rm(base, { recursive: true, force: true })
  }
}
