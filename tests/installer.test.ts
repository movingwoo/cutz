import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { runInNewContext } from "node:vm"
import { installerScenario } from "./fixtures/installer.ts"

test("Manager iCloud 단축어가 공개 설치본을 검증하고 기존 스크립트를 오프라인으로 연다", async () => {
  const manifest = JSON.parse(await readFile("install/manager.json", "utf8"))
  const blob = execFileSync("git", ["hash-object", "install/Cutz Test.js"], { encoding: "utf8" }).trim()
  assert.equal(manifest.blob, blob)
  const mocks = await readFile("tests/fixtures/scriptable.js", "utf8")
  const result = await runInNewContext(`${mocks}\n${await installerScenario()}\ninstallerScenario()`, {
    decodeBase64: (text: string) => Buffer.from(text, "base64"),
  })
  assert.equal(result, "OK")
})
