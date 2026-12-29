import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { runInNewContext } from "node:vm"
import { checkPrevious, packageCore } from "../scripts/core-package.ts"
import { temporaryKey } from "../scripts/pipeline.ts"
import { digest } from "../src/core/crypto.ts"
import { installerScenario } from "./fixtures/installer.ts"

test("같은 Core 빌드의 발행 번호를 보존하고 서명이 다른 이전 설치 정보는 거부한다", () => {
  const key = temporaryKey()
  const bases = ["a".repeat(64)]
  const source = Buffer.from("const build = 1")
  const first = packageCore(source, key, bases)
  checkPrevious(first.manifest, key)
  assert.deepEqual(packageCore(source, key, bases, first.manifest), first)
  const next = packageCore(Buffer.from("const build = 2"), key, bases, first.manifest)
  assert.ok(next.manifest.revision > first.manifest.revision)
  assert.notEqual(next.manifest.sha256, first.manifest.sha256)
  assert.throws(() => packageCore(source, key, bases, { ...next.manifest, bases: ["b".repeat(64)] }))
  assert.throws(() => packageCore(source, temporaryKey(), bases, next.manifest))
})

test("Manager 단축어가 Cutz Core를 검증하고 갱신 실패 시 기존 설치본으로 실행한다", async () => {
  const manifest = JSON.parse(await readFile("install/manager.json", "utf8"))
  const blob = execFileSync("git", ["hash-object", "install/Cutz Core.js"], { encoding: "utf8" }).trim()
  assert.equal(manifest.blob, blob)
  const core = await readFile("install/Cutz Core.js")
  const exported = JSON.parse(await readFile("install/Cutz Core.scriptable", "utf8"))
  assert.equal(exported.name, "Cutz Core")
  assert.equal(exported.script, core.toString("utf8"))
  assert.equal(core.length, manifest.bytes)
  assert.equal(digest(core), manifest.sha256)
  const mocks = await readFile("tests/fixtures/scriptable.js", "utf8")
  const result = await runInNewContext(`${mocks}\n${await installerScenario()}\ninstallerScenario()`, {
    decodeBase64: (text: string) => Buffer.from(text, "base64"),
  })
  assert.equal(result, "OK")
})
