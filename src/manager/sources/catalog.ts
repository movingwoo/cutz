import type { Descriptor, Trust, Verified } from "../../contracts/package.ts"
import { digest } from "../../packages/crypto.ts"
import { compatible, isId, validateDescriptor } from "../../packages/format.ts"
import { ensure } from "../../packages/errors.ts"
import { localFolder } from "../../platform/transport.ts"
import { exact, record } from "../../sdk/validation.ts"
import { listingText, type Listing } from "../listing.ts"

// 개별 설치에 필요한 서명과 원본 설명을 함께 보관한다. JS는 승인 후에만 받는다.
export type CatalogRow = { descriptor: string; signature: number[]; listing?: Listing }
export type SignedCatalog = { schema: 1; modules: CatalogRow[]; signature: number[] }
export type Catalog = { available: Map<string, Verified>; listings: Map<string, Listing> }

export function catalogText(modules: CatalogRow[]) {
  return JSON.stringify({ schema: 1, modules })
}

function signature(value: unknown) {
  ensure(Array.isArray(value) && value.length === 64 && value.every(n => Number.isInteger(n) && n >= 0 && n <= 255))
  return new Uint8Array(value)
}

export function verifyCatalog(p: Trust, value: unknown): Catalog {
  ensure(record(value) && exact(value, ["schema", "modules", "signature"]) && value.schema === 1)
  const { modules } = value
  ensure(Array.isArray(modules) && p.verifySignature(p.encode(catalogText(modules)), signature(value.signature)))
  const available = new Map<string, Verified>()
  const listings = new Map<string, Listing>()
  const names = new Set<string>()
  for (const row of modules) {
    ensure(record(row) && typeof row.descriptor === "string")
    const keys = ["descriptor", "signature"]
    if (row.listing !== undefined) keys.push("listing")
    ensure(exact(row, keys))
    const descriptor: Descriptor = JSON.parse(row.descriptor)
    validateDescriptor(descriptor)
    compatible(descriptor)
    const { id, kind, name } = descriptor.manifest
    // Mac에서 공유한 한글 이름은 자모가 분리된 형태로 저장될 수도 있다.
    const normalized = name.normalize("NFC").toLowerCase()
    ensure(kind === "module" && !available.has(id) && !names.has(normalized))
    names.add(normalized)
    const bytes = p.encode(row.descriptor)
    available.set(id, { descriptor, bytes, signature: signature(row.signature), hash: digest(bytes) })
    if (row.listing !== undefined) {
      const info = row.listing
      ensure(record(info) && exact(info, ["category", "tags"]) && typeof info.category === "string" && Array.isArray(info.tags))
      const listing = { category: info.category, tags: info.tags }
      listingText(id, listing)
      listings.set(id, listing)
    }
  }
  return { available, listings }
}

export function localModules() {
  if (typeof FileManager === "undefined") return []
  const { fm, base } = localFolder()
  const dir = fm.joinPath(base, "modules")
  return fm.fileExists(dir) ? fm.listContents(dir).filter(isId) : []
}
