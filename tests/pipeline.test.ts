import { test } from "node:test"
import assert from "node:assert/strict"
import { cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises"
import { execFileSync } from "node:child_process"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import {
  compileBase,
  compileModule,
  localPublicKeyFile,
  publicBase64,
  temporaryKey,
  trust,
  ids,
  json,
  writePackage,
} from "../scripts/pipeline.ts"
import { checkExports, verify } from "../src/packages/verify.ts"
import { key, pub, fixture, signed } from "./support.ts"
import { sample, other, fixtureManifest } from "./fixtures/modules.ts"
import { MANAGER } from "../src/contracts/package.ts"
import { sdkImpact } from "../scripts/sdk-impact.ts"

const p = trust(pub),
  v = fixture().candidate
for (const n of [0, 63, 65])
  test("서명 길이 " + n + " 거부", () => {
    assert.throws(() => verify(p, sample, { ...v, signature: new Uint8Array(n) }))
  })
test("다른 키·추가 필드·종류·ID·API 및 변조된 설명 거부", () => {
  for (const target of [other, MANAGER]) assert.throws(() => verify(p, target, v))
  assert.throws(() => verify(trust(publicBase64(temporaryKey())), sample, v))
  const extra = { ...v.descriptor, channel: "other" }
  assert.throws(() => verify(p, sample, signed(extra)))
  assert.throws(
    () => verify(p, sample, signed({ ...v.descriptor, manifest: { ...v.descriptor.manifest, hostApi: 1 } })),
    { code: "INCOMPATIBLE" },
  )
  const bytes = v.bytes.slice()
  bytes[0] ^= 1
  assert.throws(() => verify(p, sample, { ...v, bytes }), { code: "VERIFY_FAILED" })
  for (const bad of [{ run() {} }, { main() {} }, { run() {}, validate() {}, interactive() {} }])
    assert.throws(() => checkExports(bad, v.descriptor))
})
test("독립 빌드 입력 그래프와 모듈 버전", async () => {
  for (const kind of ["host", "manager"] as const) {
    const b = await compileBase(kind, pub)
    assert.ok(!b.inputs.some((f) => f.includes("automations/") || f.includes("tests/")))
    if (kind === "host") assert.ok(!b.inputs.some((f) => f.startsWith("src/manager/")))
    if (kind === "manager") {
      assert.ok(b.inputs.includes("src/sdk/ui/table-available.ts"))
      assert.ok(!b.inputs.includes("src/sdk/ui/table.ts"))
    }
    assert.doesNotMatch(Buffer.from(b.code).toString(), /quantityPicker|setImage|standalone\.js|__SAMPLE__/)
  }
  for (const id of await ids()) {
    const b = await compileModule(id)
    assert.equal(b.manifest.version, JSON.parse(await readFile("src/automations/" + id + "/manifest.json", "utf8")).version)
    assert.ok(!b.inputs.some((f) => f.includes("/manager/") || f.includes("/host/")))
  }
})
test("SDK 영향 검사는 서명된 JS의 변경·유지와 신규 대상을 구분하고 패키지를 쓰지 않는다", async t => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-impact-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const manager = await compileBase("manager", pub)
  const previous = await writePackage(dir, key, { ...manager, code: Buffer.concat([manager.code, Buffer.from("\n")]) })
  await writePackage(dir, key, await compileBase("host", pub))
  const { results, unused } = await sdkImpact(dir, pub)
  assert.ok(!unused.some(path => path.endsWith(".d.ts")))
  assert.ok(!unused.some(path => results.some(r => r.inputs.includes("src/sdk/" + path))))
  const m = results.find(r => r.id === "manager")!
  assert.equal(m.previous, previous.descriptor.sha256)
  assert.notEqual(m.previous, m.hash)
  const host = results.find(r => r.id === "host")!
  assert.equal(host.previous, host.hash)
  assert.ok(results.slice(2).every(r => !r.previous))
  assert.deepEqual(await readFile(join(dir, "manager/descriptor.json")), Buffer.from(previous.bytes))
})
test("SDK 로컬 영향 검사는 CI 빌드의 키를 사용하고 배포본에는 설치기 키만 허용한다", async t => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-impact-cli-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await cp("src", join(dir, "src"), { recursive: true })
  for (const path of ["scripts", "node_modules", "shortcuts"]) await symlink(resolve(path), join(dir, path), "dir")
  const env = { ...process.env }
  delete env.CUTZ_SYNC_DIR
  delete env.CI
  const run = (args: string[], ci = false) => execFileSync(process.execPath, args, {
    cwd: dir, env: ci ? { ...env, CI: "true" } : env, encoding: "utf8", stdio: "pipe",
  })
  run([resolve("scripts/build.ts"), "host"], true)
  const impact = [resolve("scripts/sdk-impact.ts")]
  await rm(join(dir, ".cutz/ci-private.pem"))
  assert.match(run([...impact, "--local"]), /^유지 host /m)
  assert.deepEqual(await readdir(join(dir, ".cutz")), ["local-build-public.txt"])
  await cp(join(dir, "dist/CutzPackages"), join(dir, "published"), { recursive: true })
  assert.throws(() => run(impact, true), /VERIFY_FAILED/)
  await writeFile(join(dir, localPublicKeyFile), pub)
  assert.throws(() => run([...impact, "--local"]), /VERIFY_FAILED/)
})
test("기본 대화형 훅 주입, 잘못된 모듈과 부작용 차단", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "cutz-sdk-"))
  t.after(() => rm(root, { recursive: true, force: true }))
  const dir = join(root, sample.id)
  await mkdir(dir)
  await writeFile(join(dir, "manifest.json"), json(fixtureManifest(sample)))
  for (const name of ["README.md", "index.test.ts"]) await writeFile(join(dir, name), "")
  const build = async (s: string) => {
    await writeFile(join(dir, "index.ts"), s)
    return compileModule(sample.id, root)
  }
  const b = await build("export default Object.freeze({validate:v=>({ok:true,value:v}),run:()=>({})})")
  assert.ok(b.inputs.some((f) => f.endsWith("sdk/default.ts")))
  for (const source of [
    "export default {run(){}}",
    "export default {validate:()=>({ok:false}),run(){}}",
    "export default {validate(){},run(){},interactive:1}",
    "new Alert();export default {}",
    "Math.random();export default {}",
    "export default {validate(){},run(){},interactive(){},settings:123}",
  ])
    await assert.rejects(build(source))
})
test("같은 패키지는 발행 번호를 유지하고 변경한 패키지만 원래 키로 갱신한다", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-publish-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const b = await compileBase("manager", pub)
  const first = await writePackage(dir, key, b)
  assert.ok(!Object.hasOwn(first.descriptor, "channel"))
  assert.equal((await writePackage(dir, key, b)).hash, first.hash)
  await assert.rejects(writePackage(dir, temporaryKey(), b))
  const next = await writePackage(dir, key, { ...b, manifest: { ...b.manifest, changes: "다른 설명" } })
  assert.equal(next.descriptor.revision, first.descriptor.revision + 1)
  assert.equal(next.descriptor.sha256, first.descriptor.sha256)
})
