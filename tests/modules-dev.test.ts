import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import { buildTarget } from "../scripts/build.ts"
import { compileModule, ids, readPackage, trust, writePackage } from "../scripts/pipeline.ts"
import { moduleTarget, MANAGER } from "../src/contracts/package.ts"
import { key, pub } from "./support.ts"
import { harness, exportedFiles, scenarios } from "./bundle.ts"

test("기본 목록 없이 한 모듈만 빌드하고 나머지 설치본 및 서명을 보존", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-dev-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const list = await ids()
  if (!list.length) return
  const [id, ...others] = list
  const item = await compileModule(id)
  const old = await writePackage(dir, "dev", key, item)
  for (const name of ["host", "manager", ...others]) await buildTarget(name, key, dir)
  const before = await exportedFiles(dir, others)
  const next = await writePackage(dir, "dev", key, {
    ...item,
    code: Buffer.concat([item.code, Buffer.from("\n")]),
  })
  assert.equal(next.descriptor.revision, old.descriptor.revision + 1)
  assert.deepEqual(await exportedFiles(dir, others), before)
  assert.equal((await readPackage(dir, moduleTarget(id), trust(pub, "dev"))).hash, next.hash)
  const mgr = await readPackage(dir, MANAGER, trust(pub, "dev"))
  assert.equal(mgr.descriptor.revision, 1)
})
test("빈 목록, 첫 모듈 추가, 설치 거절, 승인, 실제 독립 번들의 URL·사전·Manager", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-device-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const list = await ids()
  for (const id of ["host", "manager", ...list]) await buildTarget(id, key, dir)
  const options = { decodeBase64: (s: string) => Buffer.from(s, "base64") }
  const first = list[0]
  if (first) {
    const name = JSON.parse(await readFile(join(dir, "modules", first, "descriptor.json"), "utf8")).manifest.name
    const program =
      (await harness(dir)) +
      `
      seed(${JSON.stringify(await exportedFiles(dir, []))})
      ;(async()=>{
        await manage("둘러보기","목록 새로고침","내 단축어")
        checked(events.some(e=>e.includes("표시할 항목이 없습니다")),"빈 카탈로그")
        const before=snapshot("manager")
        seed(${JSON.stringify(await exportedFiles(dir, [first], false))})
        await manage("둘러보기","목록 새로고침")
        decisions.push(-1)
        await manage("둘러보기",${JSON.stringify(name)},"설치")
        checked((await call(request("${first}",{}))).error.code==="NOT_INSTALLED","승인 거절")
        await manage("둘러보기",${JSON.stringify(name)},"설치")
        checked(before===snapshot("manager"),"관리 설치본 유지")
        return "OK"
      })()`
    assert.equal(await runInNewContext(program, options), "OK")
  }
  assert.equal(await runInNewContext((await scenarios(dir)) + "scenario()", { ...options }), "OK")
})
