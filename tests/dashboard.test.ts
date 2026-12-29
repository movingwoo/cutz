import { test } from "node:test"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { join } from "node:path"
import { tmpdir } from "node:os"
import { runInNewContext } from "node:vm"
import { writeTestDev } from "./fixtures/modules.ts"
import { key } from "./support.ts"

test("WebView 준비 실패와 응답 지연 시 빈 화면을 열지 않고 같은 설치를 기본 메뉴로 관리한다", async (t) => {
  const base = await mkdtemp(join(tmpdir(), "cutz-dashboard-"))
  t.after(() => rm(base, { recursive: true, force: true }))
  await writeTestDev(base, key)
  const mock = await readFile("tests/fixtures/scriptable.js", "utf8")
  const standard = await readFile(join(base, "standalone.js"), "utf8")
  const basic = await readFile(join(base, "basic.js"), "utf8")
  await runInNewContext(
    `${mock}
    async function standard(){${standard}}
    async function basic(){${basic}}
    let runInline=standard, failure="load", loaded=0, shown=0, timers=0, timeout
    const saved=[], copied=[], opened=[]
    const Safari={open: url=>opened.push(url)}
    const Pasteboard={copyString: id=>copied.push(id)}
    const DocumentPicker={exportData: async(data,name)=>{ saved.push(name); return [name] }}
    const sheets=[],sheet=Alert.prototype.presentSheet
    Alert.prototype.presentSheet=function(){
      sheets.push({title:this.title, message:this.message, labels:this.actions})
      return sheet.call(this)
    }
    const Timer={schedule(ms,repeats,fn) {
      verifyCondition(ms===5000 && !repeats,"준비 시간 제한")
      timeout=fn
      timers++
      return {invalidate(){timers--}}
    }}
    WebView.prototype.loadHTML=async function(html) {
      if (html.includes("<textarea id=")) { this.textInput=true; return }
      loaded++
      if(failure==="load")throw Error("private")
    }
    WebView.prototype.evaluateJavaScript=async function(source,callback) {
      if(this.textInput)return textRequest.input.text
      if(failure==="empty" && !callback)return "empty"
      if((failure==="callback" && callback) || (failure==="stalled" && source.includes("requestAnimationFrame"))){
        timeout()
        return new Promise(()=>{})
      }
      if(failure==="reset" && source.includes("port.notify=function")){
        check(this.window.cutzReply && timers===0,"화면 복원 후 사용자 입력에 시간 제한 없음")
        this.close()
      }
      if((failure==="stalled" || failure==="hidden") && source.startsWith("window.Cutz.finish("))this.close()
      if(failure==="confirm"){
        if(source.startsWith("window.Cutz.finish("))this.close()
        if(this.payload?.type==="confirm" && callback)throw Error("private")
        return evaluateDashboard(this,source,callback,()=>({action:"get",id:"test-text"}))
      }
      return evaluateDashboard(this,source,callback,()=>null)
    }
    WebView.prototype.present=async function(){
      if(this.textInput)return
      verifyCondition(timers===0 && this.payload?.type==="model","화면 준비 후 타이머 정리")
      shown++
      if(failure==="present")throw Error("private")
      if(failure==="reset")this.window=undefined
      if(failure==="hidden")this.zeroHeight=true
      if(failure!=="close")return new Promise(resolve=>{this.close=resolve})
    }
    const check=verifyCondition
    ;(async()=>{
      await call(undefined,"둘러보기","입력 시험","받기")
      check(!loaded && !shown && events.includes("Cutz Manager"),"첫 설치 시 WebView 생략")
      check(sheets[0].labels.join()==="둘러보기,내 단축어,업데이트,설정","첫 화면 네 메뉴")
      check(sheets[1].labels.length===3 && !sheets[1].labels.some(x=>x.startsWith("Cutz")),"둘러보기에 모듈만 표시")
      check(sheets[2].labels.join()==="받기,기존 단축어 연결","처음에만 기존 단축어 연결")
      const path=[...files.keys()].find(k=>k.endsWith("/state.json"))
      const state=()=>JSON.parse(files.get(path).toRawString())
      const ref=state().manager.current.installId
      check(saved.join()==="입력 시험.shortcut" && copied.join()==="test-text","템플릿과 모듈 ID")
      check(!state().modules["test-text"] && state().shortcuts["test-text"].pending,"추가 승인 대기")
      await call(undefined,"내 단축어","입력 시험","추가 확인")
      check(!loaded && !shown,"재실행과 모듈 설치에 WebView 불필요")
      check((await call(textRequest)).ok,"같은 설치에서 추가 확인 및 JS 실행")
      sheets.length=0
      await call(undefined,"내 단축어",-1,"업데이트",-1,"설정","설치 상태 점검","실행 기록","확인")
      check(sheets.slice(0,6).every(x=>x.title==="Cutz Manager" && !x.message),"메뉴에 공통 제목만 표시")
      check(sheets[3].labels.join()==="새로고침","개발 모듈 가져오기 숨김")
      check(sheets[5].labels.join()==="설치 상태 점검,Manager 복구","설정 두 항목")
      check(sheets[7].title==="실행 기록" && sheets[7].labels.includes("기록 지우기"),"점검을 통한 기록 확인")
      args.queryParameters={menu:"web"}
      await call(undefined)
      failure="empty"
      await call(undefined)
      failure="callback"
      await call(undefined,"설정","설치 상태 점검")
      check(events.includes("설치 상태 점검"),"자동 전환 후 관리")
      check(!shown && timers===0,"준비 실패 시 표시 금지")
      failure="present"
      await call(undefined,"내 단축어","입력 시험","실행")
      check(!opened.length && events.includes("입력 시험 하나\\n둘"),"표시 실패 후 단축어 앱 없이 직접 실행")
      for (const step of ["화면 불러오기","첫 화면 그리기","응답 연결","화면 열기"])
        check(events.some(e=>e.startsWith("Cutz Manager "+step)),"실패 단계 "+step)
      check(!events.some(e=>e.includes("private")),"기기 오류 원문 노출 방지")
      failure="close"
      const before=events.length
      await call(undefined)
      check(events.length===before && shown===2 && timers===0,"정상 종료 시 대체 메뉴 없음")
      failure="confirm"
      await call(undefined,"설정","설치 상태 점검")
      check(shown===3 && saved.length===1 && !state().shortcuts["test-text"].pending,"연결이 끊기면 승인 취소")
      failure="reset"
      const ready=events.length
      await call(undefined)
      check(events.length===ready && shown===4 && timers===0,"표시 시 초기화된 문서 복원")
      for (const fault of ["hidden","stalled"]) {
        failure=fault
        const index=events.length
        await call(undefined,"설정","설치 상태 점검")
        check(events.slice(index).some(e=>e.startsWith("Cutz Manager 화면 열기")) && timers===0,"첫 표시 실패 후 기본 메뉴 복귀")
      }
      const count=loaded
      args.queryParameters={menu:"basic"}
      await call(undefined,"둘러보기","입력 시험",-1,-1,"설정","설치 상태 점검")
      args.queryParameters={}
      runInline=basic
      await call(undefined,"내 단축어","입력 시험","실행")
      const detail=sheets.filter(s=>s.title==="입력 시험").at(-1).labels
      check(detail.filter(s=>s.includes("실행")).join()==="실행" && !opened.length,"모듈 직접 실행 한 가지")
      check(!detail.some(s=>/갱신|편집|ID 복사|이전 파일|추가됨|기존 단축어 연결|받기/.test(s)),"불필요한 버튼 제거")
      check(copied.length===1 && loaded===count && shown===6,"강제 기본 메뉴에서 WebView 생략")
      await call(undefined,"내 단축어","입력 시험","추가 상태 초기화")
      const cleared=events.length
      await call(undefined,"내 단축어","입력 시험","실행")
      check(!opened.length && events.slice(cleared).includes("입력 시험 하나\\n둘"),"추가 기록 없이 모듈 직접 실행")
      check(state().manager.current.installId===ref && state().modules["test-text"],"기존 Manager와 모듈 유지")
      check(events.filter(e=>e.startsWith("Cutz 시작하기 ")).length===1,"설치 반복 없음")
    })()`,
    { decodeBase64: (s: string) => Array.from(Buffer.from(s, "base64")) }
  )
})

