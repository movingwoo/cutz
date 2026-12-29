import { pathToFileURL } from "node:url"
import { buildDev, devArgs } from "./build.ts"

export async function buildModules(selected?: string, github = false) {
  await buildDev(selected, github, true)
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { id, github } = devArgs(process.argv.slice(2))
  await buildModules(id, github)
}
