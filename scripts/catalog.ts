import type { KeyObject } from "node:crypto"
import { existsSync } from "node:fs"
import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { moduleTarget, type Trust, type Verified } from "../src/contracts/package.ts"
import { catalogText, verifyCatalog, type CatalogRow, type SignedCatalog } from "../src/manager/sources/catalog.ts"
import { verifyListing } from "../src/manager/listing.ts"
import { verify } from "../src/packages/verify.ts"
import { ids, publicBase64, signedBytes, trust } from "./pipeline.ts"

export function catalogRow(v: Verified, listing?: Uint8Array): CatalogRow {
  const row: CatalogRow = { descriptor: Buffer.from(v.bytes).toString("utf8"), signature: Array.from(v.signature) }
  if (listing) {
    const { category, tags } = JSON.parse(Buffer.from(listing).toString("utf8"))
    row.listing = { category, tags }
  }
  return row
}

export function signCatalog(modules: CatalogRow[], key: KeyObject): SignedCatalog {
  const signature = signedBytes(Buffer.from(catalogText(modules)), key)
  return { schema: 1, modules, signature: Array.from(signature) }
}

async function catalogRows(dir: string, p: Trust) {
  const root = join(dir, "modules")
  const rows: CatalogRow[] = []
  for (const id of existsSync(root) ? await ids(root) : []) {
    const pkg = verify(p, moduleTarget(id), {
      bytes: await readFile(join(root, id, "descriptor.json")),
      signature: await readFile(join(root, id, "descriptor.sig")),
    })
    const file = join(root, id, "listing.json")
    const listing = existsSync(file) ? await readFile(file) : undefined
    if (listing) verifyListing(p, id, JSON.parse(listing.toString()))
    rows.push(catalogRow(pkg, listing))
  }
  return rows
}

export async function writeCatalog(dir: string, key: KeyObject) {
  const p = trust(publicBase64(key))
  const catalog = signCatalog(await catalogRows(dir, p), key)
  verifyCatalog(p, catalog)
  const file = join(dir, "catalog.json")
  const data = JSON.stringify(catalog) + "\n"
  if (existsSync(file) && (await readFile(file, "utf8")) === data) return
  const tmp = await mkdtemp(join(dir, ".catalog-"))
  try {
    await writeFile(join(tmp, "catalog.json"), data)
    await rename(join(tmp, "catalog.json"), file)
  } finally {
    await rm(tmp, { recursive: true, force: true })
  }
}
