import { test } from "node:test"
import assert from "node:assert/strict"
import { runInNewContext } from "node:vm"
import { readFile } from "node:fs/promises"
import { build } from "esbuild"

test("Scriptable 파일 교체 중 예외와 중단 시 원본 및 .swap 복구", async () => {
  const mock = await readFile("tests/fixtures/scriptable.js", "utf8")
  const code = await build({
    entryPoints: ["src/platform/storage.ts"],
    platform: "neutral",
    bundle: true,
    write: false,
    target: "es2020",
    format: "iife",
    globalName: "storage",
  })
  assert.ok(
    runInNewContext(
      mock +
        "\n" +
        code.outputFiles[0].text +
        `
    const d=storage.deviceStore("Cutz/dev")
    const target="modules/a/state.json"
    const source="modules/a/staging/temp"
    d.write(target,new Uint8Array([1]))
    d.write(source,new Uint8Array([2]))
    const move=FileManager.prototype.move
    FileManager.prototype.move=function(a,b){
      if (a.endsWith(source)) throw Error("멈춤")
      move.call(this,a,b)
    }
    let failed=false
    try{d.move(source,target)}catch{failed=true}
    checked(failed && d.read(target)[0]===1,"실패 시 원본 복구")
    FileManager.prototype.move=move
    move.call(FileManager.local(),root+target,root+target+".swap")
    checked(d.read(target)[0]===1,"이동 중 강제 종료")
    d.move(source,target)
    checked(d.read(target)[0]===2 && !files.has(root+target+".swap"),"교체 재개")
    true
  `,
    ),
  )
})
