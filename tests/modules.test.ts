import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import { buildTarget } from "../scripts/build.ts"
import { compileModule, ids, readPackage, trust, writePackage } from "../scripts/pipeline.ts"
import { moduleTarget, MANAGER } from "../src/contracts/package.ts"
import { fixture, key, pub } from "./support.ts"
import { harness, exportedFiles, scenarios } from "./bundle.ts"

test("공통 모의 기기는 두 번째 페이지의 41번째 모듈까지 설치하고 확인한다", async t => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-many-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await buildTarget("host", key, dir)
  await buildTarget("manager", key, dir)
  const list = Array.from({ length: 41 }, (_, i) => "test-" + String(i).padStart(3, "0"))
  for (const id of list) {
    const { code, candidate } = fixture(moduleTarget(id))
    await writePackage(dir, key, { ...candidate.descriptor, code, inputs: [] })
  }
  const program = (await scenarios(dir, list)) + "scenario()"
  assert.equal(await runInNewContext(program, { decodeBase64: (s: string) => Buffer.from(s, "base64") }), "OK")
})

test("기본 목록 없이 한 모듈만 빌드하고 나머지 설치본 및 서명을 보존", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-build-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const list = await ids()
  if (!list.length) return
  const [id, ...others] = list
  const item = await compileModule(id)
  const old = await writePackage(dir, key, item)
  for (const name of ["host", "manager", ...others]) await buildTarget(name, key, dir)
  const before = await exportedFiles(dir, others)
  const next = await writePackage(dir, key, {
    ...item,
    code: Buffer.concat([item.code, Buffer.from("\n")]),
  })
  assert.equal(next.descriptor.revision, old.descriptor.revision + 1)
  assert.deepEqual(await exportedFiles(dir, others), before)
  assert.equal((await readPackage(dir, moduleTarget(id), trust(pub))).hash, next.hash)
  const mgr = await readPackage(dir, MANAGER, trust(pub))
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
        await manage("단축어","목록 새로고침","단축어",-1,"업데이트",-1,"설정")
        checked(events.includes("업데이트") && events.includes("설정"),"빈 목록에서 관리 메뉴 접근")
        const before=snapshot("manager")
        seed(${JSON.stringify(await exportedFiles(dir, [first], false))})
        await manage("단축어","목록 새로고침")
        const label=expectedListName(${JSON.stringify(name)})+" · 미설치"
        decisions.push(-1)
        await manage("단축어",label,"단축어 없이 연동")
        checked((await call(request("${first}",{}))).error.code==="NOT_INSTALLED","승인 거절")
        await manage("단축어",label,"단축어 없이 연동")
        checked(before===snapshot("manager"),"관리 설치본 유지")
        return "OK"
      })()`
    assert.equal(await runInNewContext(program, options), "OK")
  }
  assert.equal(await runInNewContext((await scenarios(dir)) + "scenario()", { ...options }), "OK")
})
