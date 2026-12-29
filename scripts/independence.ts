// 두 단계는 별도 프로세스에서 실행한다. 검증 시 기존 JS 또는 기기 상태를 다시 만들지 않는다.
import { execFileSync } from "node:child_process"
import { existsSync } from "node:fs"
import { readFile, writeFile, readdir, mkdir } from "node:fs/promises"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import assert from "node:assert/strict"
import { digest } from "../src/packages/crypto.ts"
import { isId } from "../src/packages/format.ts"
import { moduleTarget } from "../src/contracts/package.ts"
import { developmentKey } from "./build.ts"
import { githubDir, hasPackage } from "./dev-delivery.ts"
import {
  devDir,
  ids,
  json,
  publicBase64,
  readJSON,
  readPackage,
  trust,
  signedBytes,
  assetPath,
} from "./pipeline.ts"
import { harness, exportedFiles } from "../tests/bundle.ts"

const location = ".cutz/extension-baseline.json"
type Baseline = {
  ids: string[]
  hashes: Record<string, string>
  serial: number
  installed: [string, number[] | null][]
}
async function hashes() {
  const files = new Set(
    execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], { encoding: "utf8" })
      .split("\0")
      .filter((f) => f && existsSync(f)),
  )
  for (const name of ["AGENTS.md", "DESIGN.md", "TODO.md", "README.md"]) if (existsSync(name)) files.add(name)
  for (const dir of [devDir, "dist/dev/graphs", "dist/dev/Shortcuts"]) {
    for (const entry of await readdir(dir, { recursive: true, withFileTypes: true }))
      if (entry.isFile()) files.add(join(entry.parentPath, entry.name))
  }
  const result: Record<string, string> = {}
  for (const f of [...files].sort()) result[f] = digest(await readFile(f))
  return result
}
async function simulate(program: string, vars: Record<string, unknown>) {
  const code = (await harness()) + "\n;(async()=>{\n" + program + "\n})()"
  return runInNewContext(code, { ...vars, decodeBase64: (v: string) => Buffer.from(v, "base64") })
}
async function scenario(id: string) {
  const path = "src/automations/" + id + "/scenario.js"
  if (!existsSync(path)) throw Error("독립 실행 검증 시나리오 필요 · " + path)
  return "\nawait (async()=>{\n" + (await readFile(path, "utf8")) + "\n})()\n"
}
async function capture() {
  const list = await ids()
  const items = await Promise.all(
    list.map(async (id) => (await readJSON(join(devDir, "modules", id, "descriptor.json"))).manifest),
  )
  const files = await exportedFiles(devDir, list)
  const device = await simulate(
    `
    seed(source)
    await setup(items)
    return { serial,installed:[...files].filter(([name])=>name.startsWith(root))
      .map(([name,data])=>[name,data ? data.getBytes() : null]) }
  `,
    { source: files, items },
  )
  const base: Baseline = { ids: list, hashes: await hashes(), ...device }
  await mkdir(".cutz", { recursive: true, mode: 0o700 })
  await writeFile(location, JSON.stringify(base), { mode: 0o600 })
  console.log("기준선 저장", base.ids.join(", "), Object.keys(base.hashes).length, "파일")
}
async function check(id: string) {
  const base: Baseline = await readJSON(location)
  assert.ok(isId(id) && !base.ids.includes(id))
  assert.deepEqual(await ids(), [...base.ids, id].sort())
  const key = await developmentKey()
  const v = await readPackage(devDir, moduleTarget(id), trust(publicBase64(key), "dev"))
  const { manifest } = v.descriptor
  const before = base.hashes,
    after = await hashes()
  const allowed = new Set([
    devDir + "/modules/" + id + "/descriptor.json",
    devDir + "/modules/" + id + "/descriptor.sig",
    devDir + "/" + assetPath(v.descriptor),
    "dist/dev/graphs/" + id + ".json",
    ...[".shortcut", ".unsigned.json"].map((ext) => "dist/dev/Shortcuts/" + manifest.name + ext),
    ...["dev", "release"].flatMap((channel) =>
      [".shortcut", ".json"].map((ext) => "shortcuts/signed/" + channel + "/modules/" + id + ext),
    ),
  ])
  const target = moduleTarget(id)
  const staged = hasPackage(githubDir, target)
  if (staged) {
    const published = await readPackage(githubDir, target, trust(publicBase64(key), "dev"))
    assert.equal(published.hash, v.hash, "개발판과 GitHub 게시용 설명이 다릅니다.")
    for (const path of [
      "modules/" + id + "/descriptor.json",
      "modules/" + id + "/descriptor.sig",
      assetPath(v.descriptor),
    ])
      allowed.add(githubDir + "/" + path)
  }
  const changed = Object.keys(before).filter((path) => before[path] !== after[path])
  const extra = Object.keys(after).filter(
    (path) =>
      !Object.hasOwn(before, path) && !path.startsWith("src/automations/" + id + "/") && !allowed.has(path),
  )
  assert.deepEqual({ changed, extra }, { changed: [], extra: [] })
  const source = await exportedFiles(devDir, [id], false)
  const code = Buffer.concat([
    await readFile(join(devDir, assetPath(v.descriptor))),
    Buffer.from("\n// test update\n"),
  ])
  const update = { ...v.descriptor, revision: v.descriptor.revision + 1, bytes: code.length, sha256: digest(code) }
  const data = Buffer.from(json(update))
  const folder = "modules/" + id + "/"
  const patch = {
    [folder + "descriptor.json"]: data.toString("base64"),
    [folder + "descriptor.sig"]: signedBytes(data, key).toString("base64"),
    [assetPath(update)]: code.toString("base64"),
  }
  const result = await simulate(
    `
    serial=initialSerial
    for(const [path,bytes] of persisted) files.set(path,bytes ? Data.fromBytes(bytes) : null)
    function frozen() {
      return JSON.stringify([...files].filter(([path,data])=>data&&path.startsWith(root)&&
        !["logs/","catalog/","seen/module/"+id+"/","modules/"+id+"/","shortcuts/"+id+".json"].some(k=>path.startsWith(root+k)))
        .map(([path,data])=>[path,data.getBytes()]).sort(([a],[b])=>a.localeCompare(b)))
    }
    const original=frozen()
    seed(oldSource)
    seed(addition)
    await manage("둘러보기","목록 새로고침")
    checked((await call(request(id,{}))).error?.code==="NOT_INSTALLED","승인 전 실행")
    await manage("둘러보기",name,"설치")
    const state=()=>JSON.parse(files.get(root+"modules/"+id+"/state.json").toRawString())
    const first=state().current
    checked(first.sha256===hash && frozen()===original,"설치 격리")
    const startCount=outputs.length
    const observed=invocations.length
    ${await scenario(id)}
    checked(outputs.slice(startCount).some(r=>r.id===id && r.ok),"새 모듈 사전 호출")
    const modes = new Set(invocations.slice(observed).filter(r=>r.id===id).map(r=>r.mode))
    for(const mode of ["url","manual","dictionary"])checked(modes.has(mode),"실행 경로 누락 "+mode)
    seed(patch)
    await manage("둘러보기","목록 새로고침")
    checked(state().current.installId===first.installId,"승인 전 유지")
    await manage("업데이트",name+" 업데이트")
    checked(state().current.sha256===updated && frozen()===original,"갱신 격리")
    for(const path of [...files.keys()])if(path.startsWith(remote))files.delete(path)
    await manage("내 단축어",name,"이전 버전 복원")
    checked(state().current.installId===first.installId && frozen()===original,"오프라인 복원 격리")
    ${(await Promise.all(base.ids.map(scenario))).join("\n")}
    checked(frozen()===original,"기존 설치본 보존")
    return {installed:true,routes:[...modes].sort(),updated:true,restoredOffline:true,existingDeviceChanges:0}
  `,
    {
      id,
      name: manifest.name,
      hash: v.descriptor.sha256,
      updated: update.sha256,
      initialSerial: base.serial,
      persisted: base.installed,
      oldSource: await exportedFiles(devDir, base.ids),
      addition: source,
      patch,
    },
  )
  const report = {
    id,
    baselineFiles: Object.keys(before).length,
    githubPackageVerified: staged,
    existingFilesChanged: changed.length,
    unexpectedFiles: extra.length,
    ...result,
  }
  await writeFile("dist/extension-check.json", json(report))
  console.log(json(report))
}
if (process.argv[2] === "--capture") await capture()
else await check(process.argv[2])
