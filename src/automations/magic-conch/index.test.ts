import { test } from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { cp, mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import { writeDev } from "../../../scripts/build.ts"
import { temporaryKey } from "../../../scripts/pipeline.ts"
import type { AutomationContext, Dictionary, ResultImage } from "../../core/contracts.ts"
import { validateInput, validateManifest } from "../../core/validation.ts"
import manifest from "./manifest.json" with { type: "json" }
import { run } from "./index.ts"

const context: AutomationContext = { settings: {}, apiKey: { get: () => undefined, set() {}, remove() {} } }
const answers = [
  ["아니.", "561bc0f3cef93c28c4df2dc590b2b6b8412a17977622a20b9f89dc1621ec9226"],
  ["안돼.", "a1d423489b18d39146d4d91ecca2c21bfb719d5b376dddd0e787eab5a74bcd34"],
  ["그래.", "f7a2509f26a9991b4d43cd21ea2236a622125c0a9c0aa8c82a0ffde51581abde"],
  ["응.", "19549a20f046d3637f44ee2f11904693fcde925e8390177d9aed42a9b0bb86ea"],
]

test("텍스트 기본 문구는 직접 입력용이다. 빈 질문과 잘못된 호출은 추첨하지 않는다", (t) => {
  const info: unknown = manifest
  validateManifest(info)
  assert.equal(info.textDefault, "마법의 소라고둥님, ")
  assert.throws(() => validateManifest({ ...manifest, input: "none" }))
  assert.throws(() => validateManifest({ ...manifest, textDefault: 1 }))
  const draw = t.mock.method(Math, "random", () => 0)
  const invalid: Dictionary[] = [{}, { text: "\n  " }, { text: 1 }]
  for (const input of invalid) {
    assert.throws(() => validateInput(info, input, "dictionary"), { code: "INVALID_INPUT" })
    assert.throws(() => run(input))
  }
  assert.equal(draw.mock.callCount(), 0)
})

test("각 1/4 구간에서 원본 JPEG 한 장과 해당 대사만 선택한다", (t) => {
  let sample = 0
  const draw = t.mock.method(Math, "random", () => sample)
  for (const [position, [text, hash]] of answers.entries()) {
    for (sample of [position / 4, (position + 1) / 4 - Number.EPSILON]) {
      const images: ResultImage[] = []
      const data = run({ text: "야식 먹어도 될까요?" }, { ...context, setImage: (image) => images.push(image) })
      assert.deepEqual(data, { index: position + 1, text })
      assert.equal(images.length, 1)
      assert.equal(images[0].hideTitle, true)
      assert.ok("jpeg" in images[0])
      assert.equal(createHash("sha256").update(images[0].jpeg, "base64").digest("hex"), hash)
    }
  }
  assert.equal(draw.mock.callCount(), 8)
})

test("화면 기능이 없어도 질문과 이미지를 제외한 같은 결과를 반환한다", (t) => {
  const draw = t.mock.method(Math, "random", () => 0.6)
  assert.deepEqual(run({ text: "개인적인 질문" }, context), { index: 3, text: "그래." })
  assert.equal(draw.mock.callCount(), 1)
})

test("설치한 단축어와 Manager에서 한 번만 표시하고 자동화에서는 화면 없이 실행한다", async (t) => {
  const base = await mkdtemp(join(tmpdir(), "cutz-conch-"))
  t.after(() => rm(base, { recursive: true, force: true }))
  const root = join(base, "modules")
  await cp(import.meta.dirname, join(root, manifest.id), { recursive: true })
  await writeDev(base, temporaryKey(), root)
  const bundle = await readFile(join(base, "standalone.js"), "utf8")
  const mock = await readFile("tests/fixtures/scriptable.js", "utf8")
  await runInNewContext(`${mock}
    async function runInline(){${bundle}}
    const saved=[], copied=[], opened=[], Safari={open:url=>opened.push(url)}
    const DocumentPicker={exportData:async(_,file)=>{saved.push(file);return [file]}}
    const Pasteboard={copyString:value=>copied.push(value)}
    const id="magic-conch",name="Cutz 마법의 소라고둥"
    const request={schema:1,op:"run",id,input:{text:"개인 질문"}}
    ;(async()=>{
      await call(undefined,"둘러보기",name,"받기")
      verifyCondition(opened.join()===${JSON.stringify(manifest.devICloudURL)} && !saved.length && !copied.length,"전용 iCloud 링크")
      verifyCondition((await call(request)).error.code==="NOT_INSTALLED","추가 확인 전 실행 금지")
      await call(undefined,"내 단축어",name,"추가 확인")
      verifyCondition(opened.length===1,"설치 완료 후 링크 재호출 금지")
      let draws=0, prompts=0, shown=0, cancel=false, failure=false
      Math.random=()=>{draws++;return 0.6}
      const alert=Alert.prototype.presentAlert
      Alert.prototype.presentAlert=function(){
        if(this.input!==undefined){
          verifyCondition(this.input==="마법의 소라고둥님, ","기본 문구")
          this.input=request.input.text
          prompts++
          return cancel?-1:0
        }
        return alert.call(this)
      }
      WebView.prototype.loadHTML=function(html){
        verifyCondition(!html.includes(request.input.text) && html.includes("uncover"),"질문 비공개와 이미지 전달")
        if(failure)throw Error("WebView")
      }
      WebView.prototype.present=async()=>{shown++}
      args.queryParameters={cutz:id}
      await call(undefined)
      args.queryParameters={}
      await call(undefined,"내 단축어",name,"Manager에서 실행")
      verifyCondition(shown===2 && draws===2 && prompts===2 && !events.includes(name+" 그래."),"중복 표시 방지")
      args.queryParameters={cutz:id}
      cancel=true
      await call(undefined)
      verifyCondition(shown===2 && draws===2 && prompts===3,"취소 시 추첨 생략")
      cancel=false
      failure=true
      await call(undefined)
      verifyCondition(events.at(-1)===name+" 그래." && shown===2 && draws===3,"실패 시 같은 답 한 번 표시")
      const result=await call(request)
      verifyCondition(result.ok && JSON.stringify(result.data)===JSON.stringify({index:3,text:"그래."}),"사전 반환")
      verifyCondition((await call({...request,input:{text:" "}})).error.code==="INVALID_INPUT","빈 질문")
      verifyCondition(draws===4 && shown===2 && prompts===4,"사전 우선과 실행 횟수")
      for(const [path,file] of files)if(file && path.includes("/logs/")){
        const log=file.toRawString()
        verifyCondition(!log.includes(request.input.text) && !log.includes("그래.") && !log.includes("/9j/"),"기록")
      }
    })()
  `, { decodeBase64: (text: string) => Array.from(Buffer.from(text, "base64")) })
})
