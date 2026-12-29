import { readFile } from "node:fs/promises"
import { definitions, workflow } from "../../scripts/shortcuts.ts"
import { packageCore } from "../../scripts/core-package.ts"
import { publicBase64, temporaryKey } from "../../scripts/pipeline.ts"
import { testInstallerKey } from "../../src/bootstrap/test-installer.ts"

function launchScript() {
  const entry = definitions.find((d) => d.kind === "launcher")!
  const [first] = JSON.parse(JSON.stringify(workflow(entry, true).WFWorkflowActions))
  return first.WFWorkflowActionParameters.script.Value.string as string
}

// Scriptable 단축어에 넣는 코드에만 임시 공개 키를 주입해 두 배포본의 전환을 재현한다.
export function updateScenario() {
  const key = temporaryKey()
  const first = packageCore(Buffer.from("const name='첫 설치'"), key, ["1".repeat(64)])
  const next = packageCore(Buffer.from("const name='다음 설치'"), key, ["2".repeat(64)], first.manifest)
  const script = launchScript().replace(testInstallerKey, publicBase64(key))
  return `
    async function launchUpdate(){ ${script} }
    async function updateScenario(){
      const path="/cloud/Cutz Core.js",backup=path+".backup",check=verifyCondition
      const initial=${JSON.stringify(first.manifest)}, upgrade=${JSON.stringify(next.manifest)}
      const original=Data.fromBase64String("${first.bytes.toString("base64")}")
      const next=Data.fromBase64String("${next.bytes.toString("base64")}")
      const edited=Data.fromString("직접 수정")
      const header="// Variables used by Scriptable.\\n// icon-color: blue;\\n// icon-glyph: magic;\\n"
      const withIcon=Data.fromString(header+original.toRawString())
      let calls=0,mode="",manifest=initial
      const request=Request.prototype.load,write=FileManager.prototype.write,move=FileManager.prototype.move
      Request.prototype.load=async function(){
        calls++
        if(mode==="offline")throw Error("offline")
        this.response={statusCode:200}
        if(this.url.includes("manager.json")){
          if(mode==="bad-signature")return Data.fromString(JSON.stringify({...manifest,revision:manifest.revision+1}))
          return Data.fromString(JSON.stringify(manifest))
        }
        if(mode==="race")files.set(path,edited)
        if(mode==="bad-file")return edited
        return manifest===initial?original:next
      }
      FileManager.prototype.write=function(key,data){
        check(key.endsWith(".part"),"임시 파일")
        write.call(this,key,mode==="disk"?edited:data)
      }
      FileManager.prototype.move=function(from,to){
        if(mode==="move"&&from.endsWith(".part"))throw Error("이동 실패")
        move.call(this,from,to)
        if(mode==="corrupt"&&from.endsWith(".part"))files.set(to,edited)
      }
      files.clear()
      await launchUpdate()
      check(files.get(path)===original && calls===2,"신규 설치")
      files.set(path,withIcon)
      calls=0
      await launchUpdate()
      check(files.get(path)===withIcon&&calls===1,"아이콘 주석과 최신 버전 유지")
      manifest=upgrade
      for(mode of ["offline","bad-signature","bad-file","disk","move","corrupt"]){
        calls=0
        await launchUpdate()
        check(files.size===1&&files.get(path)===withIcon,"오류 후 원본 유지 "+mode)
        check(calls===(mode==="bad-signature"?1:2),"요청 횟수 "+mode)
      }
      mode="race"
      let refused=false
      try{await launchUpdate()}catch{refused=true}
      check(refused&&files.size===1&&files.get(path)===edited,"다운로드 중 편집")
      mode=""
      for(const file of [edited,Data.fromString(original.toRawString()+"변경")]){
        files.set(path,file)
        refused=false
        calls=0
        try{await launchUpdate()}catch{refused=true}
        check(refused&&files.get(path)===file&&calls===0,"미확인 파일 보존")
      }
      files.set(path,withIcon)
      files.set("/cloud/Cutz Test.js",edited)
      calls=0
      await launchUpdate()
      check(files.get(path)===next&&files.get(backup)===withIcon&&calls===2,"자동 갱신과 원본 백업")
      check(files.get("/cloud/Cutz Test.js")===edited,"사용자 파일 유지")
      manifest=initial
      calls=0
      await launchUpdate()
      check(calls===1&&files.get(path)===next,"이전 목록 거절")
      files.delete(path)
      mode="offline"
      await launchUpdate()
      check(files.get(path)===withIcon&&!files.has(backup),"교체 도중 종료 후 복원")
      mode=""
      manifest=upgrade
      files.set("/cloud/Cutz Test.js",original)
      await launchUpdate()
      check(files.get("/cloud/Cutz Test.js")===next,"이전 URL 호환용 사본 갱신")
      check(!events.length,"자동 갱신 중 불필요한 UI 없음")
      Request.prototype.load=request
      FileManager.prototype.write=write
      FileManager.prototype.move=move
      files.clear()
      return "OK"
    }
  `
}

// 단축어에 넣은 코드와 GitHub에 올릴 서명본을 그대로 검사한다. 개인 키와 네트워크는 필요 없다.
export async function installerScenario() {
  const manifest = await readFile("install/manager.json", "utf8")
  const source = await readFile("install/Cutz Core.js", "base64")
  return `
    ${updateScenario()}
    async function launchManager() { ${launchScript()} }
    async function installerScenario() {
      await updateScenario()
      const path = "/cloud/Cutz Core.js"
      const manifest = ${manifest}
      const data = Data.fromBase64String("${source}")
      const check = verifyCondition
      const raw = "https://raw.githubusercontent.com/movingwoo/cutz/refs/heads/main/install/"
      const api = "https://api.github.com/repos/movingwoo/cutz/"
      let mode = "", calls = 0
      Request.prototype.load = async function() {
        calls++
        check(this.onRedirect() === null, "리디렉션 차단")
        check(this.headers?.["User-Agent"]?.startsWith("Cutz"), "GitHub에 앱 이름 제공")
        const github = this.url.startsWith(api)
        if (github) check(this.headers.Accept === "application/vnd.github.raw+json", "GitHub 응답 형식")
        this.response = { statusCode: mode === "redirect" ? 302 : 200 }
        if (!github && mode === "fallback") this.response.statusCode = 404
        if (this.url.startsWith(raw + "manager.json?") || this.url === api + "contents/install/manager.json?ref=main") {
          const body = mode === "signature" ? { ...manifest, bytes: manifest.bytes + 1 } : manifest
          return Data.fromString(JSON.stringify(body))
        }
        check(this.url === (github ? api + "git/blobs/" : raw + "Cutz%20Core.js?blob=") + manifest.blob, "설치 파일 경로")
        if (mode === "denied") this.response.statusCode = github ? 403 : 503
        if (mode === "race") files.set(path, Data.fromString("user"))
        if (mode !== "damaged") return data
        const changed = data.getBytes()
        changed[0] ^= 1
        return Data.fromBytes(changed)
      }
      const before = completed
      const write = FileManager.prototype.write
      FileManager.prototype.write = function(key, file) {
        check(key.endsWith(".part"), "임시 파일")
        write.call(this, key, mode === "disk" ? Data.fromString("partial") : file)
      }
      for (mode of ["redirect", "denied", "signature", "damaged", "disk", "race"]) {
        calls = 0
        let failed = ""
        try { await launchManager() } catch (e) { failed = e.message }
        if (mode === "race") {
          check(files.size === 1 && files.get(path).toRawString() === "user", "동시 편집과 기존 스크립트 보존")
          files.clear()
        }
        check(failed && !files.size && completed === before, "실패 시 미설치 " + mode)
        if (mode === "redirect") check(/설치 정보.*302/.test(failed), "설치 정보 실패 원인")
        if (mode === "denied") check(/Cutz Core.js.*503.*403/.test(failed), "파일 실패 원인")
        check(calls === (mode === "denied" ? 3 : mode === "signature" ? 1 : 2), "다운로드 순서 " + mode)
      }
      mode = ""
      calls = 0
      FileManager.iCloud = () => { throw Error("iCloud 없음") }
      await launchManager()
      check(files.size === 1 && files.get(path) === data && calls === 2, "로컬 설치")
      files.clear()
      calls = 0
      FileManager.iCloud = () => new FileManager()
      await launchManager()
      await launchManager()
      check(files.size === 1 && files.get(path) === data && calls === 3 && completed === before+3, "최신 버전 확인")
      files.clear()
      calls = 0
      mode = "fallback"
      await launchManager()
      check(files.get(path) === data && calls === 4 && completed === before+4, "원본 주소 실패 시 서명된 Git 객체로 설치")
      return "OK"
    }
  `
}
