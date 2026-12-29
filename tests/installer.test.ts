import { test } from "node:test"
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { runInNewContext } from "node:vm"
import { pub, key } from "./support.ts"
import { signedBytes, json } from "../scripts/pipeline.ts"
import { digest } from "../src/packages/crypto.ts"
import { testInstallerKey } from "../src/host/test-installer.ts"
import { fixtureManifest } from "./fixtures/modules.ts"
import { workflow, definitions } from "../scripts/shortcuts.ts"

test("개발 Manager만 새 Core를 확인한다. 다른 파일, 중단과 오프라인, 같은 발행 번호를 구별한다", async () => {
  const def = definitions.find((d) => d.id === "cutz-manager")!
  const actions = JSON.parse(JSON.stringify(workflow(def, true))).WFWorkflowActions
  assert.match(actions[0].WFWorkflowActionIdentifier, /RunScriptInlineIntent/)
  assert.equal(actions[1].WFWorkflowActionParameters.WFInput, "scriptable:///run/Cutz%20Core")
  assert.doesNotMatch(JSON.stringify(workflow(def, false)), /RunScriptInlineIntent/)
  const script = actions[0].WFWorkflowActionParameters.script.Value.string.replace(testInstallerKey, pub)
  const mock = await readFile("tests/fixtures/scriptable.js", "utf8")
  function source(revision: number) {
    const code = Buffer.from("// Cutz " + revision)
    const data = Buffer.from(
      json({
        schema: 2,
        channel: "dev",
        manifest: fixtureManifest({ kind: "host", id: "host" }),
        revision,
        bytes: code.length,
        sha256: digest(code),
        hasSettings: false,
      }),
    )
    return [data, signedBytes(data, key), code].map((v) => v.toString("base64"))
  }
  const scenario = `
  async function launch() { ${script} }
  ;(async()=>{
    const path="/cloud/Cutz Core.js",backup=path+".previous"
    const [a,b]=${JSON.stringify([source(1), source(2)])}
    let parts=a, offline=false, pulls=0, race=false
    const prefix="https://api.github.com/repos/movingwoo/cutz/"
    const sha="1".repeat(40)
    Request.prototype.load=async function(){
      if(offline)throw Error("offline")
      this.response={statusCode:200}
      if(this.url===prefix+"commits/main")return Data.fromString(JSON.stringify({sha}))
      const index=["descriptor.json","descriptor.sig","Cutz.js"].findIndex(k=>
        this.url==="https://raw.githubusercontent.com/movingwoo/cutz/"+sha+"/published/dev/host/"+k)
      checked(index>=0,"커밋 고정")
      if(index===2){pulls++;if(race)files.set(path,Data.fromString("수동 수정"))}
      return Data.fromBase64String(parts[index])
    }
    const failed=async()=>{try{await launch();return false}catch{return true}}
    files.set(path,Data.fromString("직접 작성한 코드"))
    checked(await failed()&&files.get(path).toRawString()==="직접 작성한 코드","동일 이름 보호")
    files.delete(path)
    parts=[a[0],b[1],a[2]]
    checked(await failed()&&!files.has(path),"최초 서명 오류")
    parts=a
    await launch()
    const first=files.get(path)
    checked(first.toRawString()==="// Cutz 1","신규 설치")
    const count=pulls
    await launch()
    checked(pulls===count,"같은 코드 재다운로드 금지")
    files.clear()
    files.set(path,first)
    await launch()
    checked(pulls===count && files.get(path)===first,"다른 기기에서 같은 iCloud 원본 검증")
    const header="// Variables used by Scriptable.\\n// icon-color: blue;\\n// icon-glyph: magic;\\n"
    const icon=Data.fromString(header+first.toRawString())
    files.set(path,icon)
    offline=true
    await launch()
    offline=false
    parts=[b[0],a[1],b[2]]
    await launch()
    checked(files.get(path)===icon,"다른 서명")
    parts=[b[0],b[1],a[2]]
    await launch()
    checked(files.get(path)===icon,"코드 해시 불일치")
    parts=b
    race=true
    checked(await failed()&&files.get(path).toRawString()==="수동 수정","내려받는 동안 변경")
    race=false
    files.set(path,icon)
    const move=FileManager.prototype.move
    FileManager.prototype.move=function(from,to){
      if(to===path&&from.endsWith(".part"))throw Error("move")
      move.call(this,from,to)
    }
    await launch()
    checked(files.get(path)===icon,"교체 실패 시 복구")
    FileManager.prototype.move=move
    await launch()
    checked(files.get(path).toRawString()==="// Cutz 2","갱신")
    checked(files.get(backup)===icon,"원본 백업")
    parts=a
    await launch()
    checked(files.get(path).toRawString()==="// Cutz 2","이전 발행 거부")
    offline=true
    await launch()
    files.delete(path)
    await launch()
    checked(files.get(path)===icon,"두 이동 사이 중단 시 검증한 사본 복구")
    return true
  })()`
  assert.ok(
    await runInNewContext(mock + "\n" + scenario, { decodeBase64: (s: string) => Buffer.from(s, "base64") }),
  )
})
