import type { Library } from "./library.ts"
import type { Item } from "./actions.ts"

export type Filter = {
  query: string
  stage?: Item["stage"]
  category?: string
  byName: boolean
}
export const defaults = (): Filter => ({ query: "", byName: false })
const rank = { "복구 필요": 0, "설치": 1, "연동": 2, "미설치": 3 }
const normalize = (text: string) => text.normalize("NFC").toLowerCase().replace(/\s/g, "")
const compare = (a: string, b: string) => a.localeCompare(b, "ko")

export function filtered(library: Library, filter: Filter) {
  const query = normalize(filter.query)
  const all = [...library.items.values()].filter(item => item.shortcut).map(item => {
    const { category, tags } = library.data.listings.get(item.id) ?? { category: "기타", tags: [] }
    return { ...item, category, tags }
  })
  const categories = [...new Set(all.map(item => item.category))].sort(compare)
  const stages = [...new Set(all.map(item => item.stage))].sort((a, b) => rank[a] - rank[b])
  const rows = all.filter(item => {
    if (filter.category && item.category !== filter.category) return false
    if (filter.stage && item.stage !== filter.stage) return false
    return !query || [item.name, item.description, item.category, ...item.tags].some(v => normalize(v).includes(query))
  })
  rows.sort((a, b) => (!filter.byName && rank[a.stage] - rank[b.stage]) || compare(a.name, b.name))
  return { rows, categories, stages, total: all.length }
}
