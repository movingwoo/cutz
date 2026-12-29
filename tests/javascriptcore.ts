import { execFileSync } from "node:child_process"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { mkdtemp, writeFile, rm } from "node:fs/promises"
import { scenarios } from "./bundle.ts"
import { distributionScenario } from "./delivery-bundle.ts"

const dir = await mkdtemp(join(tmpdir(), "cutz-runtime-"))
try {
  for (const [name, make] of [
    ["modules", scenarios],
    ["installation", distributionScenario],
  ] as const) {
    const file = join(dir, name + ".js")
    await writeFile(
      file,
      (await make()) +
        `
    let verdict="PENDING"
    scenario().then(v=>verdict=v,e=>verdict=String(e)+"\\n"+e.stack)
  `,
    )
    execFileSync("swift", ["tests/fixtures/javascriptcore.swift", file], { stdio: "inherit" })
  }
} finally {
  await rm(dir, { recursive: true, force: true })
}
