import { test } from "node:test"
import assert from "node:assert/strict"
import { sign } from "node:crypto"
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import { writeTestDev } from "./fixtures/modules.ts"
import { inline, compareRelease, embedded, temporaryKey, publicBase64 } from "../scripts/pipeline.ts"
import { bytes, device, fixtures, key, pub, verify, textID, request } from "./support.ts"
import { refresh } from "../src/core/catalog.ts"
import { digest } from "../src/core/crypto.ts"
import { compare, validateRegistry } from "../src/core/validation.ts"
import { safePath } from "../src/platform/storage.ts"

const sample = await fixtures()
const mock = await readFile("tests/fixtures/scriptable.js", "utf8")
const origin = "https://github.com/cutz-test/manager"

test("상태 교체 중 이동 실패, 저장 손상, 강제 종료 후 기존 설치를 유지하고 재시도한다", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-swap-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  await writeTestDev(dir, key)
  const code = await readFile(join(dir, "standalone.js"), "utf8")
  await runInNewContext(
    `${mock}
    async function runInline(){${code}}
    ;(async () => {
      await call(undefined)
      const state = [...files.keys()].find(path => path.endsWith("/state.json"))
      const old = files.get(state).toRawString()
      const move = FileManager.prototype.move
      for (const fault of ["move", "corrupt"]) {
        let attempted = false
        FileManager.prototype.move = function(from, to) {
          if (to !== state || !from.endsWith("/item")) return move.call(this, from, to)
          attempted = true
          verifyCondition(!files.has(state) && files.has(state + ".swap"), "원본 임시 보관")
          if (fault === "move") throw Error("interrupted")
          move.call(this, from, to)
          files.set(to, Data.fromString("corrupt"))
        }
        await call(undefined, "자동화 찾기", "입력 시험")
        FileManager.prototype.move = move
        verifyCondition(attempted && files.get(state).toRawString() === old, "교체 실패 후 원본 복원")
        verifyCondition(!files.has(state + ".swap"), "복원 후 정리")
        verifyCondition((await call(textRequest)).error.code === "NOT_INSTALLED", "미완료 설치 차단")
      }
      // 이전 파일을 옮긴 직후의 디스크 상태에서 다시 시작한다.
      FileManager.local().move(state, state + ".swap")
      verifyCondition((await call(textRequest)).error.code === "NOT_INSTALLED", "중단된 교체 복구")
      await call(undefined, "자동화 찾기", "입력 시험")
      verifyCondition((await call(textRequest)).ok, "재설치와 실행")
      verifyCondition(files.has(state) && ![...files.keys()].some(k => k.endsWith(".swap")), "교체 완료")
    })()`,
    { decodeBase64: (value: string) => Array.from(Buffer.from(value, "base64")) }
  )
})

test("개발용 Manager와 모듈은 반복 빌드해도 0.0.1 한 버전만 생성한다", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "cutz-version-"))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const first = await writeTestDev(dir, key)
  const initial = await readFile(join(dir, "standalone.js"), "utf8")
  const second = await writeTestDev(dir, key)
  const rebuilt = await readFile(join(dir, "standalone.js"), "utf8")
  assert.deepEqual(second, first)
  assert.equal(initial, rebuilt)
  assert.equal(first.revision, 1)
  assert.equal(first.tag, "v0.0.1")
  assert.equal(first.manager.version, "0.0.1")
  assert.equal(first.manager.asset, "manager-0.0.1.js")
  for (const mod of first.modules) {
    assert.equal(mod.version, "0.0.1")
    assert.equal(mod.minManager, "0.0.1")
    assert.equal(mod.asset, mod.id + "-0.0.1.js")
  }
  const cloud = join(dir, "CutzDev")
  assert.deepEqual((await readdir(cloud)).sort(), ["index.json", "v0.0.1"])
  assert.deepEqual(JSON.parse(await readFile(join(cloud, "index.json"), "utf8")), ["v0.0.1"])
  const raw = await readFile(join(cloud, first.tag, "registry.json"))
  const changed = structuredClone(first)
  changed.manager.changes += " · 시험"
  const registry = bytes(JSON.stringify(changed))
  const contents = await embedded(cloud, first)
  contents[first.tag + "/registry.json"] = Buffer.from(registry).toString("base64")
  contents[first.tag + "/registry.sig"] = sign(null, registry, key).toString("base64")
  const other = await inline({ registry, sample: contents }, "Cutz Dev", pub)
  await runInNewContext(
    `${mock}
    async function runInline(){${initial}}
    async function sameBuild(){${rebuilt}}
    async function otherBuild(){${other}}
    const old = "/library/CutzDev/state.json"
    const previous = Data.fromString('{"latestVerified":{"revision":6}}')
    files.set(old, previous)
    const path = "/library/CutzDev/${digest(raw)}/state.json"
    const state = () => JSON.parse(files.get(path).toRawString())
    const original = importModule
    ;(async () => {
      importModule = () => { throw new SyntaxError("/private/hidden") }
      await call(undefined)
      verifyCondition(!state().manager, "첫 설치 실패")
      verifyCondition(events.at(-1).includes("importModule()") && !events.at(-1).includes("hidden"), "불러오기 오류")
      importModule = original
      await call(undefined, "자동화 찾기", "입력 시험")
      const ref = state().manager.current
      verifyCondition(ref.version === "0.0.1" && events.at(-1) === "Cutz Manager", "새 파일 설치")
      const result = await call(textRequest)
      verifyCondition(result.ok && result.version === "0.0.1", "모듈 버전")
      args.shortcutParameter = undefined
      await otherBuild()
      const otherState = JSON.parse(files.get("/library/CutzDev/${digest(registry)}/state.json").toRawString())
      verifyCondition(otherState.manager.current.version === "0.0.1", "같은 버전의 다른 목록")
      verifyCondition(otherState.manager.current.installId !== ref.installId, "설치 상태 분리")
      await sameBuild()
      verifyCondition(state().manager.current.installId === ref.installId, "기존 설치 유지")
      verifyCondition(files.get(old) === previous, "이전 개발 기록 보존")
      verifyCondition(!events.some(e => e.startsWith("download ")), "개발 파일 외부 요청")
    })()`,
    { decodeBase64: (value: string) => Array.from(Buffer.from(value, "base64")) }
  )
})

function runtime(code: string, dev: boolean) {
  const seed: Record<string, string> = {}
  const add = (path: string, data: Uint8Array) => {
    seed[path] = Buffer.from(data).toString("base64")
  }
  const cloud = "/cloud/CutzDev/"
  if (dev) add(cloud + "index.json", bytes(JSON.stringify([sample.second.tag])))
  for (const data of [sample.first, sample.second]) {
    const base = dev ? cloud + data.tag + "/" : origin + "/releases/latest/download/"
    const raw = bytes(JSON.stringify(data))
    add(base + "registry.json", raw)
    add(base + "registry.sig", sign(null, raw, key))
  }
  for (const [path, buf] of sample.files) add((dev ? cloud : origin + "/releases/download/") + path, buf)
  return runInNewContext(
    `${mock}
    for (const [path,base64] of Object.entries(seed)) files.set(path,Data.fromBase64String(base64))
    async function runInline(){${code}}
    scenario(${dev}).then(() => ({events, files:[...files.keys()]}))
  `,
    { seed, decodeBase64: (value: string) => Array.from(Buffer.from(value, "base64")) }
  ) as Promise<{ events: string[]; files: string[] }>
}

test("배포용 시작 코드는 GitHub 고정 경로와 배포 키를 사용하고 개발 코드를 포함하지 않는다", async () => {
  const prod = await inline(false, origin, pub)
  assert.doesNotMatch(prod, /CutzDev|\.iCloud\(|inbox\/|downloadFileFromiCloud/)
  const { events, files } = await runtime(prod, false)
  assert.ok(events.includes(origin + "/releases/latest/download/registry.json"))
  assert.ok(events.includes(origin + "/releases/download/v0.1.2/manager-0.1.2.js"))
  assert.ok(files.includes("/library/Cutz/state.json"))
  const other = await inline(false, origin, publicBase64(temporaryKey()))
  await assert.rejects(runtime(other, false), /선택되지 않은 메뉴/)
})

test("Cutz Dev는 iCloud에서 선택한 배포본을 복사하고 이후 로컬 파일만 사용한다", async () => {
  const registry = bytes(JSON.stringify(sample.second))
  const { events, files } = await runtime(await inline({ registry }, "Cutz Dev", pub), true)
  assert.ok(events.includes("download /cloud/CutzDev/index.json"))
  assert.ok(files.includes(`/library/CutzDev/${digest(registry)}/inbox/v0.1.2/registry.sig`))
  assert.ok(!events.some((label) => label.startsWith("https://")))
  const mismatch = await inline({ registry: bytes(JSON.stringify(sample.first)) }, "Cutz Dev", pub)
  await assert.rejects(runtime(mismatch, true), /시작 코드와 같은 빌드/)
})

test("Ed25519 원본 바이트, 길이와 배포 키 검사", () => {
  const file = bytes('{"schema":1}\n')
  const sig = sign(null, file, key)
  assert.ok(verify(file, sig))
  assert.ok(!verify(file.slice(0, -1), sig))
  assert.ok(!verify(file, sig.slice(0, 63)))
  assert.ok(!verify(file, new Uint8Array([...sig, 0])))
  assert.ok(!verify(file, sign(null, file, temporaryKey())))
  const changed = file.slice()
  changed[0] ^= 1
  assert.ok(!verify(changed, sig))
})

test("서명 불일치만 한 번 재시도한다. 같은 revision의 변경과 같은 버전의 해시 변경은 거부한다", async () => {
  const d = device(sample)
  d.feed.badSignatures = 1
  await refresh(d.p)
  assert.equal(d.calls.length, 2)
  await d.manage(1, 1)
  const before = d.state()
  d.feed.data.manager.changes += "!"
  await assert.rejects(refresh(d.p))
  d.feed.data.revision++
  d.feed.data.modules[0].sha256 = "a".repeat(64)
  await assert.rejects(refresh(d.p))
  assert.deepEqual(d.state(), before)
  d.store.write("releases/1/registry.sig", new Uint8Array(64))
  await d.code(request, "VERIFY_FAILED")
  d.feed.data = sample.first
  await refresh(d.p)
  assert.ok((await d.run()).ok)
})

test("목록의 경로, API, 해시, 중복 ID와 버전 규칙을 검사한다", () => {
  const first = sample.first
  const mod = first.modules[0]
  for (const data of [
    { ...first, schema: 2 },
    { ...first, tag: "v1.0.0/../file" },
    { ...first, revision: 0 },
    { ...first, manager: { ...first.manager, moduleApis: [] } },
    { ...first, manager: { ...first.manager, moduleApis: [1, 1] } },
    { ...first, modules: [mod, mod] },
    { ...first, modules: [{ ...mod, asset: "../other.js" }] },
    { ...first, modules: [{ ...mod, sha256: "broken" }] },
    { ...first, modules: [{ ...mod, version: "01.2.3" }] },
    { ...first, modules: [{ ...mod, api: 1.5 }] },
    { ...first, modules: [{ ...mod, id: "bad/id" }] },
  ])
    assert.throws(() => validateRegistry(data))
  for (const path of ["", "/var/file", "../secret", "modules/../settings", "a//b", "a\\\\b", "https://example"]) {
    assert.throws(() => safePath(path))
  }
  assert.ok(compare("0.10.0", "0.9.99") > 0)
  assert.throws(() => compareRelease(first, first))
  assert.throws(() =>
    compareRelease(first, { ...sample.second, manager: { ...first.manager, sha256: "a".repeat(64) } })
  )
})

test("모듈을 추가하면 Manager 수정 없이 ID 텍스트로 실행된다", async () => {
  const d = device(sample)
  const file = bytes("module.exports={run: async input => ({ size: Object.keys(input).length })}")
  const entry = {
    ...sample.first.modules[0],
    id: "example",
    name: "예시",
    launch: undefined,
    input: "none" as const,
    asset: "example-0.1.1.js",
    bytes: file.length,
    sha256: digest(file),
  }
  d.assets.set(sample.first.tag + "/" + entry.asset, file)
  d.feed.data.modules.push(entry)
  await d.manage(1, 3)
  const result = await d.run("example")
  assert.deepEqual(result, { ok: true, id: "example", version: "0.1.1", data: { size: 0 } })
  await d.code({ ...request, id: "example" }, "INVALID_INPUT")
  await d.code(textID, "NOT_INSTALLED")
})
