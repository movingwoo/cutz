import { execFileSync } from "node:child_process"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { readFile, mkdtemp, writeFile, rm } from "node:fs/promises"
import { testBundle } from "./fixtures/modules.ts"
import { installerScenario } from "./fixtures/installer.ts"

const dir = await mkdtemp(join(tmpdir(), "cutz-runtime-"))
try {
  const mocks = await readFile("tests/fixtures/scriptable.js", "utf8")
  const dashboard = await readFile("tests/fixtures/dashboard.js", "utf8")
  const file = join(dir, "run.js")
  await writeFile(file, `${mocks}
    ${await installerScenario()}
    let verdict="PENDING"
    installerScenario().then(v=>verdict=v,e=>verdict=String(e)+"\\n"+e.stack)
  `)
  execFileSync("swift", ["tests/fixtures/javascriptcore.swift", file], { stdio: "inherit" })
  const registry = JSON.parse(await readFile("dist/dev/CutzDev/v0.0.1/registry.json", "utf8"))
  const dice = registry.modules.find((m: { id: string }) => m.id === "roll-dice")
  if (dice) {
    await writeFile(file, `${mocks}
      async function runInline(){ ${await readFile("dist/dev/standalone.js", "utf8")} }
      ${await readFile("tests/fixtures/roll-dice.js", "utf8")}
      let verdict="PENDING"
      diceScenario(${JSON.stringify(dice.iCloudURL)}).then(v=>verdict=v,e=>verdict=String(e)+"\\n"+e.stack)
    `)
    execFileSync("swift", ["tests/fixtures/javascriptcore.swift", file], { stdio: "inherit" })
  }
  for (const fixture of [false, true]) {
    const bundle = fixture ? await testBundle() : await readFile("dist/dev/standalone.js", "utf8")
    const source = `${mocks}
      ${dashboard}
      async function runInline(){ ${bundle} }
      let verdict="PENDING"
      const start = ${fixture} ? scenario() : Promise.resolve()
      start.then(()=>dashboardScenario(${fixture})).then(v=>verdict=v,e=>verdict=String(e)+"\\n"+e.stack)
    `
    await writeFile(file, source)
    execFileSync("swift", ["tests/fixtures/javascriptcore.swift", file], { stdio: "inherit" })
  }
} finally {
  await rm(dir, { recursive: true, force: true })
}
