import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { githubDir, verifyPublished } from "../scripts/delivery.ts"
import { managerWorkflow } from "../scripts/shortcuts.ts"
import { readJSON } from "../scripts/pipeline.ts"
import { githubRepository } from "../src/host/installer.ts"
import { harness, exportedFiles } from "./bundle.ts"

// 실제 설치기에 포함된 요청만 모의 처리한다. 테스트 중에는 GitHub나 iCloud로 연결하지 않는다.
export const github = `
const prefix="https://api.github.com/repos/"+repo+"/"
let sha="3".repeat(40),offline=false
const requests=[]
Request.prototype.load=async function(){
  const url=this.url
  requests.push(url)
  if(offline)throw Error("offline")
  this.response={statusCode:200}
  if(url===prefix+"commits/main")return Data.fromString(JSON.stringify({sha}))
  if(url===prefix+"git/trees/"+sha+"?recursive=1")return Data.fromString(JSON.stringify({
    sha,truncated:false,tree:items.flatMap(({id},i)=>{
      const path="published/modules/"+id
      const rows=[{type:"tree",path,sha:i===0?sha:(i+1).toString(16).padStart(40,"0")}]
      if(payload["modules/"+id+"/listing.json"])rows.push({type:"blob",path:path+"/listing.json",sha})
      return rows
    })
  }))
  const ref=url.includes("/assets/")?"main":sha
  const start="https://raw.githubusercontent.com/"+repo+"/"+ref+"/published/"
  checked(url.startsWith(start),"같은 커밋의 원본 확인 "+url)
  checked(this.headers.Accept==="application/octet-stream","바이너리 요청")
  const path=url.slice(start.length)
  checked(payload[path],"배포 파일 누락 "+path)
  return Data.fromBase64String(payload[path])
}
`

export async function distributionScenario() {
  const ids = await verifyPublished()
  const payload = await exportedFiles(githubDir, ids)
  for (const file of ["host/Cutz.js", "host/descriptor.json", "host/descriptor.sig"])
    payload[file] = await readFile(join(githubDir, file), "base64")
  const descriptors = await Promise.all(
    ids.map((id) => readJSON(join(githubDir, "modules", id, "descriptor.json"))),
  )
  const actions = JSON.parse(JSON.stringify(managerWorkflow())).WFWorkflowActions
  return (
    (await harness(githubDir)) +
    "\nconst {payload, descriptors, items, repo}=" +
    JSON.stringify({
      payload,
      descriptors,
      items: descriptors.map((d) => d.manifest),
      repo: githubRepository,
    }) +
    "\n" +
    github +
    `
  async function shortcut(){${actions[0].WFWorkflowActionParameters.script.Value.string}}
  async function scenario(){
    await shortcut()
    const installed=files.get("/cloud/Cutz Core.js")
    checked(installed.toRawString()===Data.fromBase64String(payload["host/Cutz.js"]).toRawString(),"게시한 Host와 일치")
    await manage("단축어","목록 새로고침")
    checked(files.has(root+"manager/state.json"),"Manager 승인")
    const base=snapshot("manager")
    for(const {manifest:{name,id},shortcut:s} of descriptors){
      const title=expectedListName(name)
      checked((await call(request(id,{}))).error.code==="NOT_INSTALLED","승인 전 실행 금지")
      if(s){
        await manage("단축어",title+" · 미설치","받기")
        checked(opened.at(-1)===s.iCloudURL&&!files.has(root+"modules/"+id+"/state.json"),"URL과 설치 분리")
        const receipt=()=>JSON.parse(files.get(root+"shortcuts/"+id+".json").toRawString())
        checked(receipt().pending?.name===name,"받은 단축어 이름 유지")
        const count=opened.length
        if(count===1){
          decisions.push(-1)
          await manage("단축어",title+" · 설치","연동하기")
          checked(receipt().pending?.id===id,"설치 확인 취소 후 재시도 가능")
          decisions.push(0,-1)
          await manage("단축어",title+" · 설치","연동하기")
          checked(receipt().current?.id===id&&!receipt().pending,"연동 승인 거절 후 설치 기록 유지")
          checked((await call(request(id,{}))).error.code==="NOT_INSTALLED","연동 전 실행 차단")
        }
        await manage("단축어",title+" · 설치","연동하기")
        checked(receipt().current?.name===name,"연동된 단축어 이름 유지")
        checked(opened.length===count,"연동할 때 링크를 다시 열지 않음")
      } else await manage("단축어",title+" · 미설치","단축어 없이 연동")
      checked(files.has(root+"modules/"+id+"/state.json"),"모듈 승인")
      await manage("단축어",title+" · 연동")
    }
    checked(snapshot("manager")===base,"모듈 추가 후 관리 설치본 유지")
    offline=true
    await shortcut()
    const n=requests.length
    await manage("단축어")
    checked(files.get("/cloud/Cutz Core.js")===installed&&requests.length===n,"오프라인 실행")
    return "OK"
  }`
  )
}
