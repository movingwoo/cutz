import { test } from "node:test"
import assert from "node:assert/strict"
import { device, fixture, key, signed, text } from "./support.ts"
import type { Listing } from "../src/manager/listing.ts"
import { catalogRow, signCatalog } from "../scripts/catalog.ts"
import { verifyCatalog } from "../src/manager/sources/catalog.ts"
import { other, sample } from "./fixtures/modules.ts"
import type { Admin } from "../src/contracts/manager.ts"
import { catalog, refresh } from "../src/manager/catalog.ts"
import { failed, Library } from "../src/manager/ui/library.ts"
import { messages } from "../src/packages/errors.ts"
import { latest } from "../src/packages/activate.ts"
import { MANAGER, moduleTarget, type Manifest, type Signed } from "../src/contracts/package.ts"
import { fetchSigned } from "../src/platform/transport.ts"

test("GitHub에서 Manager 서명을 문자 변환 없이 64바이트 그대로 받는다", async () => {
  const source = { repository: "example/cutz" } as const
  const sha = "a".repeat(40)
  const signature = new Uint8Array(64).fill(0xc4)
  const previous = globalThis.Request
  class Mock {
    url: string
    response = { statusCode: 200 }
    constructor(url: string) {
      this.url = url
    }
    async load() {
      if (this.url.includes("/contents/")) return { getBytes: () => Buffer.from("Ä".repeat(64)) }
      assert.ok(this.url.startsWith("https://raw.githubusercontent.com/example/cutz/" + sha + "/published/manager/"))
      return { getBytes: () => (this.url.endsWith(".sig") ? signature : Buffer.from("{}")) }
    }
  }
  Object.assign(globalThis, { Request: Mock })
  try {
    const signed = await fetchSigned(source, MANAGER, sha)
    assert.deepEqual(signed.signature, signature)
  } finally {
    Object.assign(globalThis, { Request: previous })
  }
})

test("GitHub 목록은 한 커밋의 요청 두 번으로 받고 캐시는 서명 한 번으로 연다", async t => {
  const d = device()
  d.p.repository = "example/cutz"
  const admin = { platform: d.p, change: <T>(fn: () => T) => fn() } as Admin
  const sha = "1".repeat(40)
  const urls: string[] = []
  const rows = Array.from({ length: 100 }, (_, i) =>
    catalogRow(fixture(moduleTarget("tool-" + i)).candidate))
  rows[0].listing = { category: "도구", tags: ["변환"] }
  let body: unknown = signCatalog(rows, key)
  class Mock {
    url: string
    response = { statusCode: 200 }
    constructor(url: string) { this.url = url }
    async load() {
      urls.push(this.url)
      if (this.url.endsWith("/commits/main")) return { toRawString: () => JSON.stringify({ sha }) }
      assert.equal(this.url, "https://raw.githubusercontent.com/example/cutz/" + sha + "/published/catalog.json")
      return { getBytes: () => Buffer.from(JSON.stringify(body)) }
    }
  }
  const previous = globalThis.Request
  Object.assign(globalThis, { Request: Mock })
  t.after(() => { Object.assign(globalThis, { Request: previous }) })
  const legacy = Buffer.from(JSON.stringify([{ id: "tool-0", key: sha, hash: "a".repeat(64) }]))
  d.files.set("catalog/modules.json", legacy)
  await refresh(admin)
  assert.ok(legacy.equals(d.files.get("catalog/modules.json")!), "1.0 Manager의 배열 캐시 보존")
  assert.equal(urls.length, 2)
  const listings = new Map<string, Listing>()
  const verify = d.p.verifySignature
  let checks = 0
  d.p.verifySignature = (bytes, signature) => {
    checks++
    return verify(bytes, signature)
  }
  d.reads.length = 0
  assert.equal(catalog(d.p, undefined, listings).size, 100)
  assert.equal(checks, 1)
  assert.deepEqual(d.reads, ["catalog/signed.json"])
  assert.deepEqual(listings.get("tool-0")?.tags, ["변환"])
  d.reads.length = 0
  assert.equal(catalog(d.p, new Set(["tool-0"])).get("tool-0")?.descriptor.revision, 1)
  assert.ok(d.reads.every(path => path.startsWith("seen/module/tool-0/")), "업데이트에서 전체 목록 접근")
  const cache = d.snapshot("catalog/")
  urls.length = 0
  checks = 0
  await refresh(admin)
  assert.equal(urls.length, 2)
  assert.equal(checks, 1)
  assert.deepEqual(d.snapshot("catalog/"), cache)
  const saved = d.files.get("catalog/signed.json")!
  const broken = JSON.parse(Buffer.from(saved).toString())
  broken.remote.modules[0].listing.tags.push("위조")
  d.files.set("catalog/signed.json", Buffer.from(JSON.stringify(broken)))
  assert.equal(catalog(d.p).size, 0)
  await refresh(admin)
  assert.deepEqual(d.snapshot("catalog/"), cache)
  const tagged = rows.slice()
  tagged[0] = { ...rows[0], listing: { category: "도구", tags: ["변환", "추가"] } }
  body = signCatalog(tagged, key)
  checks = 0
  await refresh(admin)
  assert.equal(checks, 2, "검색 정보만 바뀌면 이전 목록과 새 목록의 서명만 확인한다")
  catalog(d.p, undefined, listings)
  assert.deepEqual(listings.get("tool-0")?.tags, ["변환", "추가"])
  const next = rows.slice()
  const id = moduleTarget("tool-0")
  next[0] = catalogRow(fixture(id, 2).candidate)
  body = signCatalog(next, key)
  await refresh(admin)
  assert.equal(catalog(d.p).get(id.id)?.descriptor.revision, 2)
  assert.equal(urls.length, 8)
  const stable = d.snapshot("catalog/"), seen = d.snapshot("seen/")
  const corrupted = catalogRow(fixture(moduleTarget("tool-1"), 2).candidate)
  corrupted.signature.fill(0)
  for (body of [
    { ...signCatalog(next, key), modules: [] },
    signCatalog([], key),
    signCatalog(rows, key),
    signCatalog([catalogRow(fixture(id, 2, undefined, { description: "충돌" }).candidate), ...next.slice(1)], key),
    signCatalog([catalogRow(fixture(id, 3).candidate), corrupted, ...next.slice(2)], key),
  ]) {
    await assert.rejects(refresh(admin))
    assert.deepEqual(d.snapshot("catalog/"), stable)
    assert.deepEqual(d.snapshot("seen/"), seen)
  }
})

for (const section of ["단축어", "업데이트"] as const) {
  test(section + "에서 커밋 응답이 늦어도 먼저 저장한 최신 분류를 덮어쓰지 않는다", async t => {
    const d = device()
    d.p.repository = "example/cutz"
    const manager = fixture(MANAGER)
    const session = d.install(manager)
    const admin = { platform: d.p, session, change: <T>(fn: () => T) => fn() } as Admin
    const row = catalogRow(fixture(sample).candidate)
    const older = "a".repeat(40), newer = "b".repeat(40)
    let release!: () => void
    const delayed = new Promise<void>(resolve => { release = resolve })
    let commits = 0
    const previous = globalThis.Request
    Object.assign(globalThis, { Request: class {
      response = { statusCode: 200 }
      url: string
      constructor(url: string) { this.url = url }
      async load() {
        if (this.url.endsWith("/commits/main")) {
          const sha = ++commits === 1 ? older : newer
          if (sha === older) await delayed
          return { toRawString: () => JSON.stringify({ sha }) }
        }
        if (this.url.endsWith("/catalog.json")) {
          const category = this.url.includes(older) ? "이전" : "최신"
          const body = signCatalog([{ ...row, listing: { category, tags: [] } }], key)
          return { getBytes: () => Buffer.from(JSON.stringify(body)) }
        }
        return { getBytes: () => this.url.endsWith(".sig") ? manager.candidate.signature : manager.candidate.bytes }
      }
    } })
    t.after(() => { Object.assign(globalThis, { Request: previous }) })
    const library = new Library(admin, section)
    const slow = library.refresh()
    await refresh(admin)
    const saved = d.snapshot("catalog/")
    release()
    await slow
    assert.ok(library.error.includes(messages.BUSY), library.error)
    assert.equal(library.partial, section === "업데이트")
    assert.deepEqual(d.snapshot("catalog/"), saved)
    const listings = new Map<string, Listing>()
    catalog(d.p, undefined, listings)
    assert.equal(listings.get(sample.id)?.category, "최신")
  })
}

test("통합 목록은 빈 목록을 허용하고 중복, 종류, 검색 정보와 호환성을 검사한다", () => {
  const { p } = device()
  const row = catalogRow(fixture().candidate)
  assert.equal(verifyCatalog(p, signCatalog([], key)).available.size, 0)
  for (const rows of [
    [row, row],
    [row, catalogRow(fixture(other, 1, undefined, { name: "Cutz " + sample.id }).candidate)],
    [catalogRow(fixture(MANAGER).candidate)],
    [{ ...row, listing: { category: "", tags: [] } }],
    [{ ...row, descriptor: row.descriptor.replace('"hostApi": 2', '"hostApi": 99') }],
  ]) assert.throws(() => verifyCatalog(p, signCatalog(rows, key)))
})

test("같은 커밋에서 모듈 목록과 Manager를 각각 검증하고 성공한 쪽만 갱신한다", async t => {
  const d = device()
  const session = d.install(fixture(MANAGER))
  const first = fixture(sample)
  d.install(first)
  d.p.repository = "example/cutz"
  const admin = { platform: d.p, session, change: <T>(fn: () => T) => fn() } as Admin
  const sha = "b".repeat(40)
  const urls: string[] = []
  let body = signCatalog([catalogRow(first.candidate)], key)
  const next = fixture(MANAGER, 2).candidate
  let manager: Signed = next
  let commitStatus = 200
  const previous = globalThis.Request
  Object.assign(globalThis, { Request: class {
    response = { statusCode: 200 }
    url: string
    constructor(url: string) { this.url = url }
    async load() {
      urls.push(this.url)
      if (this.url.endsWith("/commits/main")) {
        this.response.statusCode = commitStatus
        return { toRawString: () => JSON.stringify({ sha }) }
      }
      if (this.url.endsWith("/catalog.json")) return { getBytes: () => Buffer.from(JSON.stringify(body)) }
      return { getBytes: () => this.url.endsWith(".sig") ? manager.signature : manager.bytes }
    }
  } })
  t.after(() => { Object.assign(globalThis, { Request: previous }) })
  await refresh(admin)
  const cache = d.snapshot("catalog/"), modules = d.snapshot("seen/module/")
  const installed = d.snapshot("modules/"), original = d.snapshot("manager/")
  const updates = new Library(admin, "업데이트")
  const root = "https://raw.githubusercontent.com/example/cutz/" + sha + "/published/"
  const row = catalogRow(fixture(sample, 2).candidate)
  function unsupported(change: Partial<Manifest>) {
    const descriptor = fixture(other).candidate.descriptor
    const raw = signed({ ...descriptor, manifest: { ...descriptor.manifest, ...change } })
    return signCatalog([row, { descriptor: text(raw.bytes), signature: Array.from(raw.signature) }], key)
  }
  for (body of [
    unsupported({ permissions: ["future"] }),
    unsupported({ hostApi: 3 }),
    { ...signCatalog([row], key), signature: Array(64).fill(0) },
  ]) {
    urls.length = 0
    await updates.refresh()
    assert.deepEqual(updates.updates.map(u => u.id), [MANAGER.id])
    assert.match(updates.error, /모듈 목록/)
    assert.deepEqual(urls.sort(), [
      "https://api.github.com/repos/example/cutz/commits/main",
      root + "catalog.json", root + "manager/descriptor.json", root + "manager/descriptor.sig",
    ])
    assert.deepEqual(d.snapshot("catalog/"), cache)
    assert.deepEqual(d.snapshot("seen/module/"), modules)
  }
  const cached = d.snapshot("seen/manager/")
  const stale = updates.manager!
  const invalidSignature = { bytes: next.bytes, signature: new Uint8Array(64) }
  manager = invalidSignature
  await updates.refresh()
  assert.equal(updates.partial, false)
  assert.match(updates.error, /모듈 목록/)
  assert.match(updates.error, /Manager/)
  assert.equal(updates.updates.length, 0)
  body = signCatalog([row], key)
  for (manager of [
    invalidSignature,
    signed({ ...next.descriptor, manifest: { ...next.descriptor.manifest, hostApi: 3 } }),
  ]) {
    await updates.refresh()
    assert.equal(updates.partial, true)
    assert.match(updates.error, /Manager/)
    assert.deepEqual(updates.updates.map(u => u.id), [sample.id])
    assert.equal(await updates.apply([stale]), undefined)
    assert.deepEqual(d.snapshot("seen/manager/"), cached)
  }
  commitStatus = 403
  await updates.refresh()
  assert.deepEqual(updates.updates.map(u => u.id), [sample.id], "검증에 실패한 Manager는 계속 차단한다")
  commitStatus = 200
  manager = next
  await updates.refresh()
  assert.equal(updates.error, "")
  assert.deepEqual(updates.updates.map(u => u.id), [sample.id, MANAGER.id])
  assert.deepEqual(d.snapshot("manager/"), original)
  assert.deepEqual(d.snapshot("modules/"), installed)
  assert.ok(!urls.some(url => url.includes("/assets/")))
  commitStatus = 403
  urls.length = 0
  await updates.refresh()
  assert.equal(updates.error, failed)
  assert.equal(updates.checked, false)
  assert.deepEqual(updates.updates.map(u => u.id), [sample.id, MANAGER.id])
  assert.deepEqual(urls, ["https://api.github.com/repos/example/cutz/commits/main"])
  assert.deepEqual(d.snapshot("seen/manager/"), cached)
})

test("새로고침 중단 뒤 상세 메뉴와 업데이트는 이미 기록한 최신 후보를 사용한다", async t => {
  const d = device()
  const manager = fixture(MANAGER)
  const session = d.install(manager)
  d.install(fixture(sample))
  d.p.repository = "example/cutz"
  const admin = { platform: d.p, session, change: <T>(fn: () => T) => fn() } as Admin
  const sha = "a".repeat(40)
  const feed = (n: number) => signCatalog([sample, other].map(target =>
    catalogRow(fixture(target, n, undefined, { version: "0.0." + n }).candidate)), key)
  let body = feed(2)
  const previous = globalThis.Request
  Object.assign(globalThis, { Request: class {
    response = { statusCode: 200 }
    url: string
    constructor(url: string) { this.url = url }
    async load() {
      if (this.url.endsWith("/commits/main")) return { toRawString: () => JSON.stringify({ sha }) }
      if (this.url.endsWith("/manager/descriptor.json")) return { getBytes: () => manager.candidate.bytes }
      if (this.url.endsWith("/manager/descriptor.sig")) return { getBytes: () => manager.candidate.signature }
      assert.ok(this.url.endsWith("/catalog.json"))
      return { getBytes: () => Buffer.from(JSON.stringify(body)) }
    }
  } })
  t.after(() => { Object.assign(globalThis, { Request: previous }) })
  await refresh(admin)
  const shortcuts = new Library(admin, "단축어")
  const updates = new Library(admin, "업데이트")
  const stale = updates.updates[0]
  const cache = d.snapshot("catalog/")
  body = feed(3)
  d.files.set("modules/" + other.id + "/state.lock", new Uint8Array([1]))
  await updates.refresh()
  assert.match(updates.error, /모듈 목록/)
  assert.doesNotMatch(updates.error, /Manager/)
  assert.deepEqual(d.snapshot("catalog/"), cache)
  assert.equal(latest(d.p, sample)?.descriptor.revision, 3)
  assert.equal(latest(d.p, other)?.descriptor.revision, 2)
  await assert.rejects(stale.apply(), { code: "BUSY" })
  assert.match(shortcuts.reload(sample.id).update!.detail, /0\.0\.3$/)
  assert.match(updates.updates[0].detail, /0\.0\.3$/)
  assert.match(new Library(admin, "업데이트").updates[0].detail, /0\.0\.3$/)
  d.files.delete("modules/" + other.id + "/state.lock")
  await refresh(admin)
  assert.equal(latest(d.p, other)?.descriptor.revision, 3)
})
