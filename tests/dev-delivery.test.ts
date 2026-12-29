import { test } from "node:test"
import assert from "node:assert/strict"
import { cp, mkdir, mkdtemp, readFile, readdir, rm } from "node:fs/promises"
import { execFileSync } from "node:child_process"
import { join, resolve } from "node:path"
import { tmpdir } from "node:os"
import { runInNewContext } from "node:vm"
import { deliverPackage } from "../scripts/dev-delivery.ts"
import { devArgs, buildTarget } from "../scripts/build.ts"
import { github, distributionScenario } from "./delivery-bundle.ts"
import { assetPath, readJSON, readPackage, trust } from "../scripts/pipeline.ts"
import { developmentRepository } from "../src/host/test-installer.ts"
import { MANAGER } from "../src/contracts/package.ts"
import { sample, other } from "./fixtures/modules.ts"
import { fixture, key, pub } from "./support.ts"
import { harness, exportedFiles } from "./bundle.ts"

const dec = (s: string) => Buffer.from(s, "base64")
test("서명한 Manager의 설치 코드로 게시용 Core 설치, iCloud 받기·추가 확인, 오프라인 재시작", async () => {
  assert.equal(await runInNewContext((await distributionScenario()) + "\nscenario()", { decodeBase64: dec }), "OK")
})

function filesFor(f: ReturnType<typeof fixture>) {
  const root = "modules/" + f.t.id + "/"
  return {
    [root + "descriptor.json"]: Buffer.from(f.candidate.bytes).toString("base64"),
    [root + "descriptor.sig"]: Buffer.from(f.candidate.signature).toString("base64"),
    [assetPath(f.candidate.descriptor)]: Buffer.from(f.code).toString("base64"),
  }
}
test("GitHub 설치 후 iCloud 동기화 한 건만 승인하고 복원한다. 같은 번호의 다른 서명본은 거부한다", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-cloud-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await buildTarget("host", key, dir, developmentRepository)
  await buildTarget("manager", key, dir)
  const a = fixture(sample),
    b = fixture(sample, 2),
    c = fixture(other)
  const update = fixture(sample, 3)
  const conflict = fixture(sample, 2, undefined, { description: "충돌" })
  const payload = { ...(await exportedFiles(dir, [])), ...filesFor(a), ...filesFor(c) }
  const code =
    (await harness(dir)) +
    github +
    `
  ;(async()=>{
    await setup(items)
    const {id,name}=items[0]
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
    const cache=files.get(root+"catalog/modules.json").toRawString()
    await manage("둘러보기","목록 새로고침")
    checked(events.some(e=>e.startsWith("작업을 완료하지 못했습니다")),"같은 발행 번호 충돌")
    checked(cache===files.get(root+"catalog/modules.json").toRawString(),"서명된 캐시 보존")
    offline=true
    await manage("내 단축어",name,"이전 버전 복원")
    checked(ref().installId===installed && snapshot("manager")===mgr && snapshot(items[1].id)===second,"기존 설치본 유지")
    checked((await call(request(id,{}))).ok,"오프라인 사전")
    offline=false
    seed(patch)
    sha="4".repeat(40)
    Object.assign(payload,upstream)
    await manage("업데이트","업데이트 확인")
    checked(ref().installId===installed && assets()===count,"서명 확인 시 JS 다운로드 금지")
    await manage("업데이트",name+" 업데이트")
    checked(ref().sha256===upstreamHash && assets()===count+1 && opened.length===0,"GitHub에서 새 JS만 받기")
    checked(snapshot("manager")===mgr && snapshot(items[1].id)===second,"다른 설치본 보존")
    return true
  })()`
  assert.ok(
    await runInNewContext(code, {
      decodeBase64: dec,
      repo: developmentRepository,
      items: [a, c].map((x) => x.candidate.descriptor.manifest),
      payload,
      patch: filesFor(b),
      conflict: filesFor(conflict),
      upstream: filesFor(update),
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
    p = trust(pub, "dev")
  const first = await buildTarget("manager", key, from)
  await deliverPackage(from, to, MANAGER, p)
  await deliverPackage(from, to, MANAGER, p)
  assert.equal((await readPackage(to, MANAGER, p)).hash, first.hash)
  const { compileBase, writePackage } = await import("../scripts/pipeline.ts")
  const product = await compileBase("manager", "dev", pub)
  await writePackage(to, "dev", key, { ...product, code: Buffer.concat([product.code, Buffer.from("\n")]) })
  await assert.rejects(deliverPackage(from, to, MANAGER, p))
  await assert.rejects(deliverPackage(from, to, { kind: "host", id: "host" }, p))
  assert.deepEqual(devArgs([sample.id, "--github"]), { id: sample.id, github: true })
  assert.throws(() => devArgs([sample.id, other.id]))
  assert.throws(() => devArgs(["--anything"]))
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
  invoke("modules-dev.ts", [sample.id])
  const folder = join(docs, "CutzPackages/dev")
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
      await readFile(join(dir, "dist/dev/CutzPackages/dev", path)),
    )
  }
  assert.throws(() => invoke("modules-dev.ts", [sample.id, "--github"]))
})
