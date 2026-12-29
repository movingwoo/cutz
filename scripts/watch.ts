import { watch } from "node:fs"
import { readdir } from "node:fs/promises"
import { buildPackages } from "./build.ts"
import { readJSON } from "./pipeline.ts"

const pending = new Set<string>()
let timer: NodeJS.Timeout
let queue = Promise.resolve()
async function affected(path: string) {
  const match = /^src\/automations\/([^/]+)\//.exec(path)
  if (match) return [match[1]]
  const paths = await readdir("dist/graphs").catch(() => [] as string[])
  const ids = []
  for (const file of paths.filter((f) => f.endsWith(".json"))) {
    if ((await readJSON("dist/graphs/" + file)).includes(path)) ids.push(file.slice(0, -5))
  }
  return ids
}
watch("src", { recursive: true }, (_, file) => {
  if (!file || file.endsWith(".test.ts")) return
  pending.add("src/" + file)
  clearTimeout(timer)
  timer = setTimeout(() => {
    const paths = [...pending]
    pending.clear()
    queue = queue
      .then(async () => {
        const ids = new Set((await Promise.all(paths.map(affected))).flat())
        for (const id of ids) await buildPackages(id)
      })
      .catch((e) => console.error(e))
  }, 200)
})
