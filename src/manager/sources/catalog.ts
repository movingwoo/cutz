import type { Platform } from "../../contracts/package.ts"
import { isId } from "../../packages/format.ts"
import { ensure } from "../../packages/errors.ts"
import { api, download, githubCommit, localFolder } from "../../platform/transport.ts"
import { record } from "../../sdk/validation.ts"

type Entry = { id: string; key?: string; local?: boolean; listing?: boolean }
export type Listing = { commit?: string; entries: Entry[] }

export async function list(p: Platform): Promise<Listing> {
  const entries = new Map<string, Entry>()
  let commit
  if (p.repository) {
    commit = await githubCommit(p)
    const result = await download(api(p) + "/git/trees/" + commit + "?recursive=1")
    const body: unknown = JSON.parse(result.toRawString("UTF-8") ?? "null")
    const sha = (s: unknown): s is string => typeof s === "string" && /^[0-9a-f]{40}$/.test(s)
    ensure(record(body) && !body.truncated && sha(body.sha) && Array.isArray(body.tree))
    const prefix = "published/modules/"
    const listings = new Set<string>()
    for (const file of body.tree) {
      ensure(record(file) && typeof file.path === "string")
      if (!file.path.startsWith(prefix)) continue
      if (file.type === "blob" && file.path.endsWith("/listing.json")) {
        listings.add(file.path.slice(prefix.length, -"/listing.json".length))
      }
      if (file.type !== "tree") continue
      const id = file.path.slice(prefix.length)
      ensure(isId(id) && sha(file.sha) && !entries.has(id))
      entries.set(id, { id, key: file.sha })
    }
    for (const entry of entries.values()) entry.listing = listings.has(entry.id)
  }
  if (typeof FileManager !== "undefined") {
    const { fm, base } = localFolder()
    const dir = fm.joinPath(base, "modules")
    if (fm.fileExists(dir))
      for (const id of fm.listContents(dir).filter(isId)) {
        entries.set(id, { id, ...entries.get(id), local: true })
      }
  }
  return { commit, entries: [...entries.values()] }
}
