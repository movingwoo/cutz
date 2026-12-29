import { watch } from "node:fs"
import { buildDev } from "./build.ts"
import { buildModules } from "./modules-dev.ts"
import { isId } from "../src/core/validation.ts"

let timer: NodeJS.Timeout
let queue = Promise.resolve()
let full = false
const pending = new Set<string>()
function schedule(id?: string) {
  if (id && isId(id)) pending.add(id)
  else full = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    const rebuild = full
    const ids = [...pending]
    full = false
    pending.clear()
    queue = queue.then(async () => {
      if (rebuild) return buildDev()
      for (const id of ids) await buildModules(id)
    }).catch((error) => console.error(error))
  }, 200)
}
for (const path of ["src", "release.json"]) {
  watch(path, { recursive: path !== "release.json" }, (_, file) => {
    const id = path === "src" && file ? /^automations[\\/]([^\\/]+)/.exec(file)?.[1] : undefined
    schedule(id)
  })
}
schedule()
