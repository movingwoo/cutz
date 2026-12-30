import { test } from "node:test"
import assert from "node:assert/strict"
import { device, fixture, key } from "./support.ts"
import { listingText, type Listing } from "../src/manager/listing.ts"
import { signedBytes } from "../scripts/pipeline.ts"
import { sample } from "./fixtures/modules.ts"
import type { Admin } from "../src/contracts/manager.ts"
import { catalog, refresh } from "../src/manager/catalog.ts"
import { MANAGER } from "../src/contracts/package.ts"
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

test("GitHub 발행 시점 고정, 변경된 설명만 요청, 서명과 부분 응답 실패 시 캐시 유지", async () => {
  const d = device()
  d.p.repository = "example/cutz"
  const admin = { platform: d.p, change: <T>(fn: () => T) => fn() } as Admin
  const sha = "1".repeat(40)
  const urls: string[] = []
  let state = "good"
  const v = fixture().candidate
  const info = { category: "도구", tags: ["변환"] }
  const signature = Array.from(signedBytes(Buffer.from(listingText(sample.id, info)), key))
  const listing = Buffer.from(JSON.stringify({ id: sample.id, ...info, signature }))
  class Mock {
    url: string
    response = { statusCode: 200 }
    constructor(url: string) {
      this.url = url
    }
    async load() {
      const url = this.url
      urls.push(url)
      if (url.endsWith("/commits/main")) return { toRawString: () => JSON.stringify({ sha }) }
      if (url.endsWith("?recursive=1"))
        return {
          toRawString: () =>
            JSON.stringify({
              sha: "b".repeat(40),
              truncated: state === "partial",
              tree:
                state === "empty"
                  ? []
                  : [
                      { type: "blob", path: "published/modules/" + sample.id + "/listing.json", sha },
                      {
                        path: "published/modules/" + sample.id,
                        type: "tree",
                        sha: (state === "bad" ? "3" : "2").repeat(40),
                      },
                    ],
            }),
        }
      assert.ok(url.startsWith("https://raw.githubusercontent.com/example/cutz/" + sha + "/published/modules/"))
      if (url.endsWith("/listing.json")) return { getBytes: () => listing }
      return {
        getBytes: () => (url.includes(".json") ? v.bytes : state === "bad" ? new Uint8Array(64) : v.signature),
      }
    }
  }
  const previous = globalThis.Request
  Object.assign(globalThis, { Request: Mock })
  try {
    await refresh(admin)
    assert.equal(urls.filter((u) => u.includes("descriptor")).length, 2)
    assert.ok(!urls.some((u) => u.includes("/assets/")))
    assert.equal(urls.filter(u => u.endsWith("/listing.json")).length, 1)
    const listings = new Map<string, Listing>()
    catalog(d.p, undefined, listings)
    assert.deepEqual(listings.get(sample.id)?.tags, ["변환"])
    const cache = d.snapshot("catalog/")
    urls.length = 0
    await refresh(admin)
    assert.ok(!urls.some((u) => u.includes("descriptor") || u.endsWith("/listing.json")))
    for (state of ["bad", "empty", "partial"]) {
      await assert.rejects(refresh(admin))
      assert.deepEqual(d.snapshot("catalog/"), cache)
      assert.equal(catalog(d.p).get(sample.id)?.hash, v.hash)
    }
  } finally {
    Object.assign(globalThis, { Request: previous })
  }
})
