import { imageRenderer } from "../../platform/image.ts"

// 목록의 문자열은 textContent로만 표시하고, 고정 아이콘에만 SVG 마크업을 사용한다.
export const page = String.raw`<!doctype html>
<html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>Cutz Manager</title>
<style>
:root{color-scheme:light dark;--bg:#f4f6fa;--ink:#15203b;--soft:#5d6b82;--line:#e4e8f1;--card:white;--blue:#2755db;--tint:#eaf0ff;--red:#bd3142;--tab:rgba(255,255,255,.94);--gold:#94520e}
@media(prefers-color-scheme:dark){:root{--bg:#101217;--card:#1c2029;--ink:#f5f6ff;--soft:#aeb8cc;--line:#303746;--tint:#23365e;--blue:#92b4ff;--tab:rgba(27,31,39,.94);--red:#ff808b;--gold:#ffd186}}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{background:var(--bg);color:var(--ink);margin:0;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;letter-spacing:-.025em;word-break:keep-all;overflow-wrap:anywhere}
body,button{-webkit-user-select:none;user-select:none}
button,input,textarea{font:inherit;color:inherit;letter-spacing:inherit;border:0;background:none}
button{display:flex;align-items:center;justify-content:center;gap:7px;padding:0;cursor:pointer;min-height:44px;font-weight:620}
button:active{opacity:.6}button:disabled{opacity:.45;cursor:default}
svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;flex-shrink:0}
#app{margin:0 auto;max-width:948px;padding:calc(18px + env(safe-area-inset-top)) max(19px,env(safe-area-inset-right)) calc(120px + env(safe-area-inset-bottom)) max(19px,env(safe-area-inset-left))}
.bar,.flex,.row,.title,.brand,.chips,.search{display:flex;align-items:center;gap:10px}
.bar,.title{justify-content:space-between}
.brand{gap:8px;font-size:23px;letter-spacing:-1px;font-weight:800}
.logo{width:31px;height:31px;color:#3764f7;fill:currentColor;stroke:none}
.dev{font-size:10px;background:var(--tint);color:var(--blue);padding:2px 6px;letter-spacing:.05em;border-radius:6px;font-weight:750}
.circle{width:44px;height:44px;border:1px solid var(--line);border-radius:50%;background:var(--card)}
h1,h2,h3,p{margin:0}
.title{margin:23px 0 16px}
h1{font-size:31px;letter-spacing:-.055em;line-height:1.24}
h2{font-size:18px;margin:25px 3px 11px;font-weight:710;letter-spacing:-.04em}
h3{font-size:17px;line-height:1.35}
p,.muted,small{font-size:14px;color:var(--soft);line-height:1.55}
small{font-size:12px;display:block}
.link{font-size:14px;color:var(--blue);min-width:44px;align-self:center}
.link svg{width:17px}
.search{padding:0 13px;background:var(--card);border:1px solid var(--line);border-radius:15px;height:47px;color:var(--soft)}
.search input{min-width:0;width:100%;outline:none;color:var(--ink)}
.search:focus-within{border-color:var(--blue)}
.chips{gap:7px;margin:14px 0 20px}
.chips button{font-size:14px;background:var(--card);border:1px solid var(--line);color:var(--soft);border-radius:24px;min-height:36px;padding:0 16px}
.chips .on{background:var(--ink);border-color:var(--ink);color:var(--bg)}
.cards{display:grid;gap:12px;grid-template-columns:minmax(0,1fr)}
.card,.box{border-radius:20px;border:1px solid var(--line);background:var(--card);box-shadow:0 3px 10px #202e4c04;overflow:hidden}
.card{display:flex;flex-direction:column;position:relative;padding:17px}
.card .row{gap:13px}
.tile{display:grid;place-items:center;width:52px;height:52px;border-radius:15px;background:linear-gradient(145deg,#5685fc,#214ed5);color:white;flex-shrink:0;box-shadow:inset 0 1px 1px #ffffff50}
.tile svg{width:29px;height:29px;stroke-width:1.75}
.cutz-inventory{background:linear-gradient(145deg,#53a0de,#1664a4)}
.grow{flex:1;min-width:0}
.kind{color:var(--blue);font-size:12px;font-weight:650}
.meta{font-size:12px;display:flex;gap:7px;align-items:center;color:var(--soft);margin-top:3px}
.card p{margin-top:13px;font-size:14px;flex:1}
.card .open{text-align:left;justify-content:start;display:block}
.card .open:after{content:"";position:absolute;inset:0}
.card .action{position:relative;min-height:37px;min-width:58px;padding:0 13px;border-radius:22px;font-size:14px;z-index:1}
.action{border-radius:14px;padding:10px 16px;background:var(--tint);color:var(--blue);font-weight:700;font-size:15px}
.primary{background:#2f59df;color:#fff}
.red{color:var(--red)}
.status{font-weight:600;color:var(--gold);margin-top:9px}
.box{margin-bottom:13px}
.box .line{width:100%;padding:14px 16px;text-align:left;font-size:15px;justify-content:start;gap:11px;min-height:55px}
.line+.line{border-top:1px solid var(--line)}
.line span{text-align:left;flex:1}
.line>svg:last-child{width:16px;color:var(--soft)}
.note{padding:12px 3px}
.detail{display:flex;gap:15px;align-items:center;margin:26px 0 18px}
.detail h1{font-size:25px}
.detail .tile{height:68px;width:68px;border-radius:20px}
.detail .tile svg{width:36px;height:36px}
.detail+p{font-size:16px}
.wide{width:100%;margin:14px 0}
.empty{padding:35px 16px;text-align:center}
.empty svg{width:38px;height:38px;color:var(--blue);margin-bottom:12px}
.empty p{margin:8px auto 18px;max-width:340px}
.empty button{margin:auto}
nav{background:var(--tab);backdrop-filter:blur(24px);-webkit-backdrop-filter:blur(24px);position:fixed;bottom:0;left:0;right:0;border-top:1px solid var(--line);z-index:3;padding:7px 9px calc(8px + env(safe-area-inset-bottom));display:flex;justify-content:center}
nav button{flex:1;flex-direction:column;max-width:165px;font-size:11px;line-height:1.4;gap:4px;color:var(--soft);min-height:48px;position:relative}
nav button.on{color:var(--blue)}
nav .dot:after{position:absolute;width:7px;height:7px;border-radius:50%;background:#fa653e;top:1px;left:calc(50% + 11px);content:""}
#overlay{position:fixed;inset:0;z-index:6;display:flex;align-items:flex-end;justify-content:center;background:rgba(15,25,45,.4);padding:12px 12px max(12px,env(safe-area-inset-bottom))}
#overlay:empty{display:none}
.dialog{width:100%;max-width:490px;padding:22px;max-height:86vh;overflow:auto;border-radius:24px;background:var(--card);box-shadow:0 12px 50px #0001}
.dialog h2{margin:0 0 12px;font-size:21px}
.dialog p{white-space:pre-wrap;-webkit-user-select:text;user-select:text}
.dialog button{width:100%;margin-top:12px}
.dialog input,.dialog textarea{width:100%;padding:14px;background:var(--bg);border-radius:12px;margin-top:15px;-webkit-user-select:text;user-select:text}
.dialog textarea{min-height:140px}
#busy{position:fixed;top:0;left:0;right:0;background:var(--blue);height:3px;z-index:9}
[hidden]{display:none!important}
@media(min-width:670px){#app{padding:calc(26px + env(safe-area-inset-top)) 36px 125px}.cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.card{padding:20px}.narrow{max-width:650px;margin:auto}#overlay{align-items:center}.title{margin:32px 0 21px}h1{font-size:36px}}
@media(max-width:360px){.card{padding:13px}.tile{width:43px;height:43px}.card .action{padding:0 9px;min-width:49px}.card .row{gap:9px}h3{font-size:15px}}
</style></head><body>
<main id="app"></main><nav aria-label="메뉴"></nav><div id="overlay"></div><div id="busy" role="progressbar" hidden></div>
<script>
"use strict";
${imageRenderer}
const paths={
 "cutz-inventory":"m3 6 1.8 2L8 4m3 2h10M3 13l1.8 2L8 11m3 2h10M3 20l1.8 2L8 18m3 2h10",
 grid:"M4 3h6v7H3V4zM14 3h6l1 1v6h-7zM3 14h7v7H4l-1-1zM14 14h7v6l-1 1h-6z",
 compass:"M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0Zm-5-5-3 7-7 3 3-7z",
 refresh:"M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6m-5 4a8 8 0 0 0 14 3l3-3m0 6v-6h-6",
 settings:"M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-7 2v4",
 history:"M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2",
 search:"M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-2 6 6 6",
 back:"m15 5-7 7 7 7",forward:"m9 5 7 7-7 7",play:"M6 3v18l14-9z",
 down:"M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4",
 check:"M21 12a9 9 0 1 1-5-8M8 11l4 4 9-10",
 edit:"m4 16 12-12 4 4-12 12-5 1zM14 6l4 4",
 trash:"M3 6h18M9 6V3h6v3m4 0-1 15H6L5 6m5 4v7m4-7v7"
}
const app=document.querySelector("#app"), nav=document.querySelector("nav"), overlay=document.querySelector("#overlay"), busy=document.querySelector("#busy")
const kinds={standalone:"독립형",linked:"모듈",helper:"관리 도구",launcher:"관리 도구",module:"모듈"}
let data,tab,detail,query="",filter="",reply,scroll=0
function el(tag,cls="",label=""){const e=document.createElement(tag);e.className=cls;e.textContent=label;return e}
function icon(key){
 const svg=document.createElementNS("http://www.w3.org/2000/svg","svg")
 svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("aria-hidden","true")
 const path=document.createElementNS(svg.namespaceURI,"path");path.setAttribute("d",Object.hasOwn(paths,key)?paths[key]:paths.grid);svg.append(path);return svg
}
function button(label,fn,cls="",symbol){
 const e=el("button",cls);e.type="button";e.setAttribute("aria-label",label)
 if(symbol)e.append(icon(symbol))
 if(cls!=="circle")e.append(el("span","",label))
 e.onclick=fn;return e
}
function tile(item){const e=el("div","tile "+item.id);e.append(icon(item.id));return e}
function send(answer){
 if(!reply)return
 const fn=reply;reply=null;overlay.replaceChildren();busy.hidden=false;app.inert=nav.inert=true;fn(answer)
}
function fire(action,id){send({action,id:id||""})}
function go(next,id){
 if(id&&!detail)scroll=window.scrollY
 const backToList=detail&&!id&&next===tab
 detail=id;tab=next
 if(!id&&!backToList){query="";filter=""}
 draw();window.scrollTo(0,backToList?scroll:0)
}
function line(label,fn,symbol,red=false){
 const b=button(label,fn,"line"+(red?" red":""),symbol);b.append(icon("forward"));return b
}
function label(item){
 if(item.pending)return "추가 확인 필요 · "+item.pending
 if(item.found===false)return "이름 미확인"+(item.current?" · 마지막 확인 "+item.current:"")
 if(item.template&&(item.current||item.found)&&!item.linked)return "모듈 연결 필요"
 if(item.template&&item.linked&&!item.current&&!item.found)return "단축어 추가 필요"
 if(item.current)return "추가 확인 · "+item.current
 if(item.found)return "이름 일치 · 버전 미확인"
 if(item.linked)return "모듈 설치됨"
 return ""
}
function registered(i){return !!(i.current||i.pending||i.found||i.linked)}
function primary(i){
 if(i.kind==="module")return i.linked?["실행","manual"]:["설치","module"]
 if(i.pending)return ["추가 확인","confirm"]
 if(i.fileUpdate)return ["갱신","get"]
 if(i.found===false)return ["다시 받기","get"]
 if(i.current||i.found){
   if(i.kind==="helper")return ["조회","sync"]
   if(i.kind==="launcher")return ["편집","edit"]
   if(i.kind==="linked"&&!i.linked)return ["연결","module"]
   return ["실행","run"]
 }
 return ["받기","get"]
}
function entry(i){
 const card=el("article","card"),row=el("div","row"),main=button(i.name,()=>go(tab,i.id),"open grow")
 main.replaceChildren(el("h3","",i.name))
 const meta=el("div","meta");meta.append(el("span","kind",kinds[i.kind]),el("span","",i.version));main.append(meta)
 const [title,action]=primary(i)
 row.append(tile(i),main,button(title,()=>fire(action,i.id),"action"))
 card.append(row,el("p","",i.description))
 let status=label(i)
 if(i.moduleUpdate)status+=" · 모듈 업데이트"
 if(status)card.append(el("small",i.pending||i.found===false?"status":"muted",status))
 return card
}
function section(root,title,list){
 if(!list.length)return
 if(title)root.append(el("h2","",title))
 const grid=el("div","cards");list.forEach(i=>grid.append(entry(i)));root.append(grid)
}
function empty(title,msg,action,fn){
 const box=el("div","box empty");box.append(icon("grid"),el("h3","",title),el("p","",msg))
 if(action)box.append(button(action,fn,"action"));return box
}
function showDetail(i){
 const root=el("div","narrow");app.append(root)
 root.append(button("돌아가기",()=>go(tab),"link","back"))
 const top=el("div","detail"),text=el("div")
 text.append(el("h1","",i.name),el("p","",kinds[i.kind]+" · "+i.version));top.append(tile(i),text)
 root.append(top,el("p","",i.description))
 const [labelText,action]=primary(i)
 root.append(button(labelText,()=>fire(action,i.id),"action primary wide"))
 if(label(i))root.append(el("p","note",label(i)))
 const add=(box,name,key,symbol,red=false)=>box.append(line(name,()=>fire(key,i.id),symbol,red))
 if(i.kind!=="module"){
   root.append(el("h2","","Apple 단축어"))
   const box=el("div","box")
   if(i.template&&!i.preconfigured)add(box,"모듈 ID 복사 · "+i.id,"copyID","grid")
   if(action!=="get")add(box,i.preconfigured?"단축어 추가 화면 열기":i.cloud?"iCloud에서 받기":"단축어 파일 받기","get","down")
   if(action!=="confirm"&&(!i.current||i.found===false||i.fileUpdate))add(box,"이미 추가했어요","confirm","check")
   if(i.pending)add(box,"추가 대기 취소","cancelPending","back")
   if(i.kind==="helper"&&action!=="sync")add(box,"이미 설치한 도구로 이름 확인","sync","check")
   if(action!=="edit")add(box,"단축어 앱에서 편집","edit","edit")
   if(i.previous)add(box,"이전 파일 받기 · "+i.previous,"previous","history")
   if(i.found!=null||i.current||i.pending)add(box,"관리 기록 지우기","forget","trash",true)
   root.append(box)
   const note=i.kind==="standalone"?"추가 후에는 Scriptable 없이 실행됩니다.":i.kind==="helper"?"단축어 이름만 대조합니다. 내용과 버전은 확인하지 않습니다.":"Scriptable에 저장한 ‘"+(data.dev?"Cutz Test":"Cutz")+"’를 엽니다."
   root.append(el("p","note",note+" 단축어 자체는 단축어 앱에서 길게 눌러 삭제하세요."))
   if(i.template&&!i.linked)root.append(el("p","note",i.preconfigured
     ?"iCloud에서 단축어를 추가한 뒤 여기서 ‘추가 확인’을 누르세요. 이름과 ID는 설정되어 있습니다."
     :"최초 한 번, 가져오기 질문에 ID를 붙여넣고 ‘"+i.name+"’으로 추가하세요. 추가 확인 후 모듈을 설치합니다."))
   if(i.battery)root.append(el("p","note","Scriptable 알림을 허용하세요. 잠금 중에도 쓰려면 개인용 자동화에서 배터리 잔량을 사전으로 전달하세요."))
 }
 if((i.kind==="linked"||i.kind==="module")&&(!i.template||i.linked)){
   root.append(el("h2","","Cutz 모듈 · "+(i.linked||"미설치")))
   const box=el("div","box")
   if(!i.linked||i.moduleUpdate)add(box,i.linked?"업데이트 · "+i.available:"모듈만 설치","module","down")
   if(i.linked){
     add(box,"Manager에서 실행","manual","play")
     if(i.settings)add(box,"설정 변경","settings","settings")
     if(i.restore)add(box,"이전 버전 복원 · "+i.restore,"restore","history")
     add(box,"재설치","reinstall","refresh")
     add(box,"모듈 삭제","remove","trash",true)
   }
   root.append(box)
 }
}
function draw(){
 app.replaceChildren();nav.replaceChildren()
 const tools=i=>i.kind==="helper"||i.kind==="launcher"
 const updates=data.items.filter(i=>i.moduleUpdate||i.fileUpdate)
 const tabs=[["mine","내 단축어","grid"],["explore","둘러보기","compass"],["updates","업데이트","refresh"],["settings","설정","settings"]]
 tabs.forEach(([key,name,symbol])=>{
   const b=button(name,()=>go(key),tab===key?"on":"",symbol)
   if(tab===key)b.setAttribute("aria-current","page")
   if(key==="updates"&&(updates.length||data.update))b.classList.add("dot")
   nav.append(b)
 })
 const item=data.items.find(i=>i.id===detail)
 if(item)return showDetail(item)
 detail=null
 const bar=el("div","bar"),brand=el("div","brand")
 const logo=icon("grid");logo.classList.add("logo")
 logo.firstChild.setAttribute("d","M12 1 23 7 12 13 1 7zM1 11l3-1.6 8 4.4 8-4.4 3 1.6-11 6zM1 15l3-1.6 8 4.4 8-4.4 3 1.6-11 6z")
 brand.append(logo,el("span","","Cutz"))
 if(data.dev)brand.append(el("span","dev","DEV"))
 bar.append(brand,button("실행 기록",()=>go("logs"),"circle","history"))
 const title=el("div","title")
 title.append(el("h1","",tab==="logs"?"실행 기록":tabs.find(t=>t[0]===tab)[1]))
 const helper=data.items.find(i=>i.kind==="helper")
 const sync=()=>{if(!helper)return;if((helper.current||helper.found)&&helper.found!==false)fire("sync");else go(tab,helper.id)}
 if(tab==="mine"&&helper)title.append(button("이름 확인",sync,"link","check"))
 if(tab==="updates"||tab==="explore")title.append(button("새로고침",()=>fire(tab==="explore"&&data.moduleFeed?"refreshModules":"refresh"),"link","refresh"))
 app.append(bar,title)
 if(data.unavailable)app.append(button("목록을 다시 불러오세요",()=>fire("refresh"),"action wide"))
 if(tab==="mine"){
   const mine=data.items.filter(i=>registered(i)&&!tools(i))
   section(app,"",mine)
   if(!mine.length)app.append(empty("추가한 단축어가 없습니다","실행할 모듈을 골라 단축어 앱에 추가하세요.","둘러보기",()=>go("explore")))
 }else if(tab==="explore"){
   const search=el("div","search"),input=el("input"),chips=el("div","chips"),results=el("div")
   input.type="search";input.placeholder="단축어 검색";input.setAttribute("aria-label",input.placeholder);input.value=query
   search.append(icon("search"),input);app.append(search,chips,results)
   function filterList(){
     results.replaceChildren()
     const matches=data.items.filter(i=>(!filter||i.kind===filter||(filter==="helper"&&tools(i)))&&(i.name+" "+i.description).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
     if(!filter&&!query.trim()&&data.items.every(tools)){
       if(!data.unavailable)results.append(el("p","note","등록된 모듈이 없습니다."))
     }else if(!matches.length)results.append(empty("일치하는 단축어가 없습니다","검색어나 종류를 바꿔 보세요."))
     section(results,"",matches.filter(i=>!tools(i)))
     section(results,"관리 도구",matches.filter(tools))
   }
   input.oninput=()=>{query=input.value;filterList()}
   for(const k of ["","linked","standalone","helper"].filter(k=>!k||data.items.some(i=>i.kind===k))){
     const chip=button(kinds[k]||"전체",()=>{filter=k;for(const c of chips.children)c.classList.toggle("on",c===chip);filterList()},filter===k?"on":"");chips.append(chip)
   }
   filterList()
 }else if(tab==="updates"){
   if(data.moduleFeed)app.append(button("모듈 새로고침",()=>fire("refreshModules"),"action wide","refresh"))
   if(data.moduleImport)app.append(button("개발 모듈 가져오기",()=>fire("importModules"),"action wide","down"))
   if(data.update)app.append(button("Manager 업데이트 · "+data.update,()=>fire("updates"),"action primary wide"))
   if(!updates.length&&!data.update)app.append(empty("확인된 업데이트가 없습니다","새로고침으로 배포 목록을 확인하세요."))
   for(const i of updates){
     const box=el("div","box")
     if(i.fileUpdate)box.append(line(i.name+" 단축어 · "+i.fileVersion,()=>fire("get",i.id),"down"))
     if(i.moduleUpdate)box.append(line(i.name+" 모듈 · "+i.available,()=>fire("module",i.id),"down"))
     app.append(box)
   }
 }else if(tab==="logs"){
   if(!data.logs.length)app.append(empty("모듈 실행 기록이 없습니다","기기에서 실행한 모듈의 최근 기록을 표시합니다."))
   const box=el("div","box")
   for(const log of data.logs){
     const row=el("div","line");row.append(el("h3","",data.items.find(i=>i.id===log.id)?.name||log.id),el("p","",new Date(log.time).toLocaleString()+" · "+(log.ok?"성공":log.code)));box.append(row)
   }
   if(data.logs.length)app.append(box,button("기록 지우기",()=>fire("clear"),"red wide"))
 }else{
   app.append(el("h3","","Manager "+data.version),el("p","note",data.origin))
   const box=el("div","box")
   box.append(line("설치 상태 점검",()=>fire("inspect"),"check"),line("Manager 복구",()=>fire("recover"),"refresh"),line("실행 기록",()=>go("logs"),"history"))
   if(data.dev)box.append(line("개발 파일 가져오기",()=>fire("import"),"down"))
   if(helper)box.append(line("단축어 이름 확인",sync,"check"))
   app.append(box);section(app,"관리 도구",data.items.filter(tools))
 }
}
function promptUser(q){
 const form=el("div","dialog");form.setAttribute("role","dialog");form.setAttribute("aria-modal","true")
 if(q.type==="show"&&q.image?.hideTitle)form.setAttribute("aria-label",q.title)
 else form.append(el("h2","",q.title))
 if(q.type==="show"&&q.image){
   const host=el("div")
   form.append(host)
   showResultImage(host,q.image,q.message)
 }else form.append(el("p","",q.message))
 if(q.type==="choose")q.actions.forEach((a,i)=>form.append(button(a,()=>send(i),"action")))
 else if(q.type==="number"||q.type==="multiline"){
   const n=q.type==="number",field=el(n?"input":"textarea")
   if(n){field.type="number";field.inputMode="decimal";field.min=q.field.min;field.max=q.field.max;field.step="any"}
   field.value=q.value??""
   field.setAttribute("aria-label",q.message);field.required=true;form.append(field,button(n?"확인":"실행",()=>{if(field.reportValidity())send(field.value)},"action primary"))
 }else form.append(button(q.action||"확인",()=>send(true),q.destructive?"action red":"action primary"))
 if(q.type!=="show")form.append(button("취소",()=>send(q.type==="choose"?-1:false),"link"))
 overlay.append(form);form.querySelector("input,textarea")?.focus()
}
window.Cutz={
 receive(q,done){
   if(reply)throw Error("대기 중인 작업이 있습니다.")
   reply=done;busy.hidden=true;overlay.replaceChildren()
   if(q.type==="model"){
     app.inert=nav.inert=false;data=q.model
     if(!tab)tab=data.items.some(i=>registered(i)&&!["launcher","helper"].includes(i.kind))?"mine":"explore"
     draw()
   }else promptUser(q)
 },
 finish(message){
   reply=null;busy.hidden=true;nav.replaceChildren();nav.hidden=true;overlay.replaceChildren()
   app.replaceChildren(empty("다시 열어 주세요",message))
 }
}
</script></body></html>`

