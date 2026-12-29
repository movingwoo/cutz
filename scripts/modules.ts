import { pathToFileURL } from "node:url"
import { buildPackages, buildArgs } from "./build.ts"

export async function buildModules(selected?: string, github = false) {
  await buildPackages(selected, github, true)
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { id, github } = buildArgs(process.argv.slice(2))
  await buildModules(id, github)
}
