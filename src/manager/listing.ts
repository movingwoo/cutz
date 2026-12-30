import type { Trust } from "../contracts/package.ts"
import { ensure } from "../packages/errors.ts"
import { exact, record } from "../sdk/validation.ts"

export type Listing = { category: string; tags: string[] }
export type SignedListing = Listing & { id: string; signature: number[] }

function label(v: unknown): v is string {
  return typeof v === "string" && !!v && v === v.trim() && !/[\x00-\x1f]/.test(v) && v.length <= 40
}

// 검색 정보는 이전 Core가 읽는 실행 설명과 독립적으로 서명한다.
export function listingText(id: string, listing: Listing) {
  const { category, tags } = listing
  ensure(label(category) && Array.isArray(tags) && tags.length <= 32 && tags.every(label))
  ensure(new Set(tags).size === tags.length)
  return JSON.stringify({ id, category, tags })
}

export function verifyListing(p: Trust, id: string, raw: unknown): SignedListing {
  ensure(record(raw) && exact(raw, ["id", "category", "tags", "signature"]) && raw.id === id)
  const { signature, category, tags } = raw
  ensure(label(category) && Array.isArray(tags))
  ensure(Array.isArray(signature) && signature.length === 64 && signature.every(n => Number.isInteger(n) && n >= 0 && n <= 255))
  const listing = { id, category, tags, signature }
  ensure(p.verifySignature(p.encode(listingText(id, listing)), new Uint8Array(signature)))
  return listing
}
