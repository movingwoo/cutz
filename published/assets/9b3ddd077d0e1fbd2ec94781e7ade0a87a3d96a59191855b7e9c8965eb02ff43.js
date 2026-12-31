(() => {
function k(e){return Object.freeze(e)}function U(e,t,r){return typeof e=="number"&&Number.isSafeInteger(e)&&e>=t&&e<=r}function $(e,t){if(!U(t,1,Number.MAX_SAFE_INTEGER))throw Error("\uC120\uD0DD\uD560 \uD56D\uBAA9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.");return Math.floor(e.random()*t)}function A(e){if(!e||typeof e!="object"||Array.isArray(e))return!1;let t=Object.getPrototypeOf(e);return t===null||Object.getPrototypeOf(t)===null&&t.constructor?.name==="Object"}function P(e,t=new Set){if(e===null||typeof e=="string"||typeof e=="boolean")return!0;if(typeof e=="number")return Number.isFinite(e);if(!A(e)&&!Array.isArray(e)||t.has(e)||Object.getOwnPropertySymbols(e).length)return!1;let r=Object.keys(e);if(Array.isArray(e)&&(e.length!==r.length||r.some((n,i)=>n!==String(i)))||Object.getOwnPropertyNames(e).length!==r.length+Number(Array.isArray(e)))return!1;t.add(e);let o=r.every(n=>P(Object.getOwnPropertyDescriptor(e,n)?.value,t));return t.delete(e),o}var L=e=>A(e)&&P(e);function S(e,t){return Object.keys(e).length===t.length&&t.every(r=>Object.prototype.hasOwnProperty.call(e,r))}var d={count:4,result:"\uB2F9\uCCA8",rest:"\uAF5D"};function m(e){return e.trim().split(/,|\r\n?|\n/).map(t=>t.trim())}function g(e){if(e.length<2||e.length>10)return"\uCC38\uAC00\uC790\uB294 2~10\uBA85\uC73C\uB85C \uC815\uD574 \uC8FC\uC138\uC694.";let t=new Set;for(let[r,o]of e.entries()){if(!o)return r+1+"\uBC88\uC9F8 \uC774\uB984\uC744 \uC785\uB825\uD574 \uC8FC\uC138\uC694.";let n=o.normalize("NFC");if(t.has(n))return r+1+"\uBC88\uC9F8 \uC774\uB984\uC774 \uC55E\uC758 \uC774\uB984\uACFC \uAC19\uC544\uC694.";t.add(n)}return""}function z(e){let{names:t,results:r}=e;if(!S(e,["names","results"])||!Array.isArray(t)||!Array.isArray(r)||t.length!==r.length||!t.every(i=>typeof i=="string")||!r.every(i=>typeof i=="string"))return{ok:!1};let o=t.map(i=>i.trim()),n=r.map(i=>i.trim());return g(o)||n.includes("")?{ok:!1}:{ok:!0,value:{names:o,results:n}}}function I(e){let t=e.map((n,i)=>i),r=t.map(n=>[n]);function o(n,i){let s=!1;for(let a=n;a+1<t.length;a+=2){if(!i&&e[t[a]]<e[t[a+1]])continue;let c=t[a];t[a]=t[a+1],t[a+1]=c,s=!0}s&&t.forEach((a,c)=>r[a].push(c))}for(let n=0;n<4;n++)o(t.length===2?0:n%2,!0);for(let n=0;n<t.length;n++)o(n%2,!1);return r}function x(e,t){let r=new Alert;return r.title=e,r.message=t,r}function D(e,t,r,o="\uCDE8\uC18C"){let n=x(e,t);for(let i of r)n.addAction(i);return n.addCancelAction(o),n.presentSheet()}async function C(e,t,r){let o=x(e,t);return o.addAction("\uD655\uC778"),r&&o.addAction(r),await o.presentAlert()===1&&!!r}async function E(e,t,r,o=""){let n=x(e,o);for(let{label:i,value:s}of t)n.addTextField(i,s);return n.addAction(r),n.addCancelAction("\uCDE8\uC18C"),await n.presentAlert()!==0?null:t.map((i,s)=>n.textFieldValue(s))}async function y(e){if(typeof Timer>"u")return e();let t,r=new Promise((o,n)=>{t=Timer.schedule(5e3,!1,()=>n(new Error("\uD654\uBA74 \uC900\uBE44 \uC2DC\uAC04 \uCD08\uACFC")))});try{return await Promise.race([e(),r])}finally{t?.invalidate()}}function N(e,t,r){let o="cutz-action://local/"+UUID.string().toLowerCase()+"/",n=!1,i=t.map((s,a)=>o+a);return e.shouldAllowRequest=({url:s})=>{let a=i.indexOf(s);return!n&&a>=0&&(n=!0,r(a)),s==="about:blank"||s.startsWith("data:image/")},i}function h(e){return JSON.stringify(e).replace(/</g,"\\u003c")}function R(e,t=!0){return`<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${t?"img-src data:; ":""}style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>${e.style}</style></head><body>${e.body}
<script>${e.script}</script></body></html>`}async function M(e){let t=new WebView;function r(){let l="",f=new Promise(p=>{l=N(t,["read"],()=>p(!0))[0]});return{url:l,ready:f}}let o=r(),n=R({style:e.style,body:e.body,script:`
document.currentScript.remove()
let url=${h(o.url)}, pending
function send(value){
  // \uC774\uC804 \uBA54\uC2DC\uC9C0\uB97C \uC77D\uAE30 \uC804\uC5D0\uB294 \uC0C8 \uBA54\uC2DC\uC9C0\uB85C \uB36E\uC5B4\uC4F0\uAC70\uB098 \uAC19\uC740 \uB9C1\uD06C\uB97C \uB2E4\uC2DC \uBCF4\uB0B4\uC9C0 \uC54A\uB294\uB2E4.
  if(!url||pending)return Promise.resolve(false)
  return new Promise(resolve=>{
    pending={value,resolve}
    const link=document.createElement("a")
    link.hidden=true
    link.href=url
    document.body.append(link)
    link.click()
    link.remove()
  })
}
function take(next){
  if(!pending)return null
  url=next
  const {value,resolve}=pending
  pending=undefined
  resolve(true)
  return value
}
function dispose(){
  url=""
  pending?.resolve(false)
  pending=undefined
  editor=undefined
  document.body.replaceChildren()
}
window.addEventListener("pagehide",dispose,{once:true})
let editor=(()=>{
${e.script}
})()
`});await y(async()=>{if(e.shareFiles){let l="https://"+UUID.string().toLowerCase()+".invalid/",f=t.shouldAllowRequest,p=!0;t.shouldAllowRequest=v=>!p||v.url!==l?f(v):(p=!1,!0);try{await t.loadHTML(n,l)}finally{t.shouldAllowRequest=f}}else await t.loadHTML(n);if(await t.evaluateJavaScript('typeof editor==="object" && !!editor',!1)!==!0)throw Error("\uD654\uBA74 \uC900\uBE44 \uC2E4\uD328")});let i,s=!1,a=!1;function c(l){return!i||s?Promise.resolve(null):Promise.race([i,t.evaluateJavaScript(l,!1)])}return{call(l,...f){if(s)return Promise.resolve(null);let p=`editor[${h(l)}](...${h(f)})`;return i?c(p):y(()=>t.evaluateJavaScript(`Promise.resolve().then(()=>${p}).then(completion,()=>completion(null))`,!0))},async next(){if(s)return null;if(a)throw Error("\uC774\uBBF8 \uD654\uBA74 \uC751\uB2F5\uC744 \uAE30\uB2E4\uB9AC\uACE0 \uC788\uC2B5\uB2C8\uB2E4.");a=!0;try{return i??(i=t.present(e.fullscreen??!1).then(()=>(s=!0,null))),!await Promise.race([i,o.ready])||s?null:(o=r(),await c(`take(${h(o.url)})`))}finally{a=!1}},async close(){s=!0,await i}}}var O="#007AFF",j="#0062CC",w="#75BBFF",u="#BDD3F2",T="radial-gradient(ellipse at 46% 0%,#164D96,transparent 72%),linear-gradient(150deg,#0B244A,#061022)";var B=`
<main id="setup">
  <header><h1>\uC0AC\uB2E4\uB9AC \uD0C0\uAE30</h1></header>
  <section>
    <div class="row">
      <h2>\uCC38\uAC00\uC790</h2>
      <div class="mode" role="group" aria-label="\uCC38\uAC00 \uBC29\uC2DD">
        <button id="numbers" aria-pressed="true">\uBC88\uD638</button>
        <button id="names" aria-pressed="false">\uC774\uB984</button>
      </div>
    </div>
    <div class="stepper" id="people">
      <button aria-label="\uCC38\uAC00\uC790 \uC904\uC774\uAE30">\u2212</button><b>${d.count}\uBA85</b><button aria-label="\uCC38\uAC00\uC790 \uB298\uB9AC\uAE30">+</button>
    </div>
    <div id="entry" hidden>
      <textarea id="list" rows="2" aria-label="\uCC38\uAC00\uC790 \uC774\uB984" placeholder="\uD64D\uAE38\uB3D9, \uC784\uAEBD\uC815, \uC7A5\uAE38\uC0B0, \uC804\uC6B0\uCE58" autocorrect="off" spellcheck="false"></textarea>
      <p class="row"><span>\uC27C\uD45C\uB098 \uC904\uBC14\uAFC8\uC73C\uB85C \uAD6C\uBD84</span><b id="size"></b></p>
    </div>
  </section>
  <section>
    <div class="row">
      <h2>\uACB0\uACFC</h2>
      <div class="mode" role="group" aria-label="\uACB0\uACFC \uC785\uB825 \uBC29\uC2DD">
        <button id="byCount" aria-pressed="true">\uC778\uC6D0\uBCC4</button>
        <button id="byList" aria-pressed="false">\uBAA9\uB85D</button>
      </div>
    </div>
    <div id="counts">
      <div id="groups"></div>
      <div class="row" id="rest">
        <input aria-label="\uB098\uBA38\uC9C0 \uACB0\uACFC" value="${d.rest}" placeholder="\uACB0\uACFC \uC785\uB825">
        <span>\uB098\uBA38\uC9C0 <b></b></span>
      </div>
      <button id="add">\uFF0B \uACB0\uACFC \uCD94\uAC00</button>
    </div>
    <div id="bulk" hidden>
      <textarea id="results" rows="2" aria-label="\uACB0\uACFC \uBAA9\uB85D" placeholder="\uD55C\uC2DD, \uC77C\uC2DD, \uC911\uC2DD, \uC591\uC2DD" autocorrect="off" spellcheck="false"></textarea>
      <p class="row"><span>\uC27C\uD45C\uB098 \uC904\uBC14\uAFC8\uC73C\uB85C \uAD6C\uBD84</span><b id="total"></b></p>
    </div>
  </section>
  <p id="error" role="alert"></p>
  <button id="start" class="primary">\uC2DC\uC791</button>
</main>
<template id="group">
  <div class="row outcome">
    <input placeholder="\uACB0\uACFC \uC785\uB825">
    <div class="stepper"><button>\u2212</button><b></b><button>+</button></div>
  </div>
</template>
<main id="board" hidden>
  <header class="row"><h1>\uC0AC\uB2E4\uB9AC \uD0C0\uAE30</h1><span id="tally" role="status"></span></header>
  <div id="track" aria-hidden="true">
    <div id="starts"></div>
    <svg id="ladder" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none"></svg>
    <div id="goals"></div>
  </div>
  <div id="players" role="group" aria-label="\uCC38\uAC00\uC790"></div>
  <button id="all" class="primary">\uC804\uCCB4 \uD655\uC778</button>
</main>
<p id="failure" role="alert" hidden></p>`,q=`
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:${T} fixed;color:#f8fbff;color-scheme:dark;
  font:16px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;
  font-variant-numeric:tabular-nums;letter-spacing:-.02em;word-break:keep-all}
main{margin:auto;--pad:clamp(14px,4.5vw,28px);padding:max(var(--pad),env(safe-area-inset-top))
  max(var(--pad),env(safe-area-inset-right)) max(var(--pad),env(safe-area-inset-bottom))
  max(var(--pad),env(safe-area-inset-left))}
h1,h2,p{margin:0}
h1{font-size:30px;letter-spacing:-.045em}
h2{font-size:19px;letter-spacing:-.03em}
button,input,textarea{appearance:none;min-width:0;border:0;font:inherit;color:inherit;letter-spacing:inherit}
button{min-height:44px;padding:0;background:none;font-weight:650;cursor:pointer;touch-action:manipulation;
  -webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}
button:disabled{opacity:.4;cursor:default}
button:enabled:active{background:#ffffff1a}
button:focus-visible,input:focus,textarea:focus{outline:2px solid ${w};outline-offset:1px}
.primary{border-radius:16px;height:54px;background:${O};font-size:19px;width:100%;font-weight:700}
.primary:enabled:active{background:${j}}
.row,.stepper{display:flex;align-items:center;justify-content:space-between;gap:8px}
#setup{min-height:100vh;min-height:100dvh;max-width:492px;display:flex;flex-direction:column;
  padding-top:max(clamp(22px,6vh,60px),env(safe-area-inset-top));gap:clamp(12px,2.7vh,24px)}
#setup header{text-align:center;margin-bottom:clamp(0px,1.1vh,12px)}
section{border:1px solid #b0d5ff33;border-radius:22px;background:#8cbfff12;
  padding:12px clamp(12px,4vw,22px) 18px;box-shadow:inset 0 1px #ffffff08}
.mode{display:flex;background:#06193680;border-radius:13px;padding:3px;color:${u}}
.mode button{min-height:38px;width:60px;font-size:15px;border-radius:10px}
.mode [aria-pressed=true]{background:#3866a4;color:white;box-shadow:0 1px 4px #00163866}
.stepper{gap:0;border-radius:13px;flex-shrink:0;background:#91bcff1c}
.stepper button{width:44px;font-weight:500;font-size:24px;color:${w};border-radius:inherit}
.stepper b{text-align:center;min-width:38px}
#people,#entry,#bulk,.outcome,#rest{margin-top:10px}
#people{height:58px;background:none}
#people button{background:#76b6ff24;width:52px;height:48px;font-size:28px}
#people b{font-size:27px}
section p{margin-top:6px;font-size:14px;color:${u}}
#add{display:block;width:100%;color:#97d1ff;font-size:15px;margin:6px 0 -10px;border-radius:12px}
input,textarea{background:#05143085;box-shadow:inset 0 0 0 1px #9fc8ff2b;border-radius:12px;
  padding:11px 12px;line-height:1.4;width:100%;resize:none;display:block}
input::placeholder,textarea::placeholder{color:#a2b9d5}
#rest span{color:${u};min-width:126px;text-align:center}
#rest b{color:white}
#error:empty{display:none}
#error{color:#ffceb4;text-align:center;font-weight:550;font-size:15px}
#failure{text-align:center;padding:25vh 24px 0;line-height:1.6}
@media(max-height:650px){
  #setup{gap:10px}
  #setup header{margin:0}
  h1{font-size:24px}
  section{padding-block:8px 12px}
  #people{height:48px}
  #people,#entry,#bulk,.outcome,#rest{margin-top:6px}
  .primary{height:48px}
}
`,F=`
#board{min-height:100vh;min-height:100dvh;max-width:740px;display:grid;grid-template-rows:auto 1fr auto auto;
  grid-template-columns:minmax(0,1fr);gap:clamp(10px,1.9vh,18px)}
#tally{font-weight:600;color:${u}}
#track{container-type:inline-size;display:grid;grid-template-rows:auto minmax(80px,1fr) auto;border:1px solid #b7d7ff22;border-radius:22px;
  padding:clamp(12px,2vh,22px) 4px;background:radial-gradient(#91c6ff1c 1px,transparent 1px) center/16px 16px,#041a3999}
#starts,#goals{display:grid;grid-template-columns:repeat(var(--count),minmax(0,1fr));justify-items:center}
.dot,#starts label,#goals span{display:grid;place-items:center;font-weight:750;color:#082142;background:var(--color);letter-spacing:-.03em}
.dot{height:32px;min-width:32px;border-radius:50%}
#starts label,#goals span{min-width:0;min-height:34px;width:calc(100% - 6px);max-width:140px;padding:4px 2px;
  border-radius:11px;text-align:center;white-space:pre-wrap;text-wrap:balance;word-break:normal;overflow-wrap:anywhere;line-height:1.2;
  font-size:14px;font-size:clamp(9px,calc((100cqw / var(--count) - 4px) / 3),16px)}
#starts label{cursor:pointer;touch-action:manipulation;-webkit-user-select:none;user-select:none}
#starts label:active{filter:brightness(.85)}
#track.dense :is(label,span){width:calc(100% - 3px);border-radius:8px;min-height:28px;padding-inline:0}
#goals span:not(.open){max-width:32px;background:#214575;color:#c3daff;font-size:17px}
#ladder{contain:size;width:100%;height:100%;min-height:0;overflow:visible}
#ladder path{fill:none;stroke:#5d80ac;stroke-width:3.5;stroke-linejoin:round;stroke-linecap:round;
  vector-effect:non-scaling-stroke}
#ladder .trace{stroke:var(--color);stroke-width:6}
.moving{stroke-dasharray:1;animation:trace 1.25s linear}
@keyframes trace{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
#players{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.player{display:flex;text-align:left;align-items:center;gap:10px;padding:6px 10px;min-height:58px;
  color:#f5faff;border:1px solid #ffffff21;border-radius:15px;background:#8ebcff1a}
.player.selected{border-color:var(--color);background:#9ac6ff30}
.player .dot{flex-shrink:0}
.face{position:relative}
.face::before,.face::after{content:"";position:absolute}
.face::before{width:3px;height:4px;top:30%;border-radius:2px;box-shadow:-5px 0,5px 0}
.face::after{width:10px;height:5px;bottom:23%;border-bottom:2.5px solid;border-radius:50%}
.player div{min-width:0;line-height:1.25}
.player span:not(.dot),.player strong{display:block;overflow-wrap:anywhere}
.player.open div span{color:${u};font-weight:550;font-size:13px}
.player strong{color:var(--color);font-size:16px}
#all:disabled{background:#8ebcff19;color:${u};opacity:1}
@media(max-width:365px),(max-height:650px){
  #board{padding-block:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-bottom));gap:6px}
  #players{gap:4px}
  .player{min-height:44px;gap:7px;padding:3px 7px}
  .player .dot{height:25px;min-width:25px;font-size:14px}
  .player strong{font-size:14px}
  #track{padding-block:9px}
  .dense #ladder path{stroke-width:2.5}
  .dense #ladder .trace{stroke-width:4}
}
@media(min-width:610px) and (orientation:landscape){
  #board{max-width:1040px;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-content:center;
    grid-template-rows:1fr auto 1fr;gap:10px 20px}
  #board header{align-self:end;grid-area:1/2}
  #track{grid-area:1/1/4/2;min-height:230px}
  #players{grid-area:2/2}
  #all{grid-area:3/2;align-self:start}
}
@media(min-width:520px) and (orientation:landscape) and (max-height:460px){
  #board{grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;
    padding-inline:max(12px,env(safe-area-inset-left)) max(12px,env(safe-area-inset-right));gap:6px 12px}
  #board header{grid-area:1/1}
  #board h1{font-size:20px}
  #tally{font-size:14px}
  #track{grid-area:2/1/4/2;min-height:0}
  #players{grid-area:1/2/3/3;align-self:center}
  #all{grid-area:3/2;height:44px}
}
@media(prefers-reduced-motion:reduce){.moving{animation:none}}
`;var H=String.raw`
const $=selector=>document.querySelector(selector)
const splitList=${m},checkNames=${g}
const list=$("#list"),bulk=$("#results"),rest=$("#rest input"),start=$("#start"),add=$("#add")
const groups=[]
let named=false,byList=false,count=${d.count},submitted=false
function participants(){
  if(!named)return Array.from({length:count},(_,i)=>(i+1)+"번")
  return list.value.trim()?splitList(list.value):[]
}

function refresh(){
  const names=participants()
  $("#size").textContent=names.length+"명"
  $("#people b").textContent=count+"명"
  $("#people button:first-child").disabled=count<=2
  $("#people button:last-child").disabled=count>=10
  const left=names.length-groups.reduce((sum,g)=>sum+g.count,0)
  add.disabled=left<=1||groups.length>=9
  $("#rest b").textContent=Math.max(0,left)+"명"
  groups.forEach(({row,input,count,minus,plus},i)=>{
    const label="결과 "+(i+1)
    input.setAttribute("aria-label",label)
    row.querySelector("b").textContent=count+"명"
    const remove=i>0&&count===1
    minus.textContent=remove?"×":"−"
    minus.setAttribute("aria-label",label+(remove?" 삭제":" 인원 줄이기"))
    minus.disabled=!i&&count===1
    plus.setAttribute("aria-label",label+" 인원 늘리기")
    plus.disabled=left<=1
  })
  const results=byList?(bulk.value.trim()?splitList(bulk.value):[])
    :groups.flatMap(g=>Array(g.count).fill(g.input.value.trim()))
  $("#total").textContent=results.length+" / "+names.length+"개"
  const nameError=checkNames(names)
  let problem=nameError
  if(!problem&&byList){
    const blank=results.indexOf("")
    if(blank>=0)problem=(blank+1)+"번째 결과를 입력해 주세요."
    else if(results.length!==names.length)problem="결과를 참가자 수에 맞춰 "+names.length+"개 입력해 주세요."
  }else if(!problem){
    const blank=groups.findIndex(g=>!g.input.value.trim())
    if(left<1)problem="결과 인원을 "+(1-left)+"명 줄여 주세요."
    else if(blank>=0)problem=(blank+1)+"번째 결과를 입력해 주세요."
    else if(!rest.value.trim())problem="나머지 결과를 입력해 주세요."
    else while(results.length<names.length)results.push(rest.value.trim())
  }
  $("#error").textContent=(named&&!list.value)||(byList&&!bulk.value&&!nameError)?"":problem
  start.disabled=submitted||!!problem
  return {names,results}
}

function addGroup(text){
  const row=$("#group").content.firstElementChild.cloneNode(true)
  const input=row.querySelector("input")
  const [minus,plus]=row.querySelectorAll("button")
  const group={row,input,count:1,minus,plus}
  groups.push(group)
  input.value=text
  minus.onclick=()=>{
    if(group.count===1){
      groups.splice(groups.indexOf(group),1)
      row.remove()
    }else group.count--
    refresh()
  }
  plus.onclick=()=>{group.count++;refresh()}
  $("#groups").append(row)
  refresh()
  if(!text)input.focus()
}

function modes(first,second,primary,alternate,field,select){
  function change(usingList){
    select(usingList)
    $(first).setAttribute("aria-pressed",String(!usingList))
    $(second).setAttribute("aria-pressed",String(usingList))
    $(primary).hidden=usingList
    $(alternate).hidden=!usingList
    refresh()
    if(usingList)field.focus()
  }
  $(first).onclick=()=>change(false)
  $(second).onclick=()=>change(true)
}
modes("#numbers","#names","#people","#entry",list,value=>named=value)
modes("#byCount","#byList","#counts","#bulk",bulk,value=>byList=value)
$("#people button:first-child").onclick=()=>{count--;refresh()}
$("#people button:last-child").onclick=()=>{count++;refresh()}
$("#setup").oninput=refresh
add.onclick=()=>addGroup("")
addGroup("${d.result}")

start.onclick=()=>{
  if(document.hidden||submitted)return
  const input=refresh()
  if(start.disabled)return
  submitted=true
  document.activeElement.blur()
  $("#setup").inert=true
  start.disabled=true
  start.textContent="사다리 준비 중…"
  send(input)
}
function stop(message){
  if($("#setup"))$("#setup").hidden=true
  $("#board").hidden=true
  $("#failure").hidden=false
  $("#failure").textContent=message
  return true
}
`,W=String.raw`
function play(assignments,paths){
  const n=assignments.length
  const colors=["#71ebd4","#ffda75","#ffa5b6","#b9afff","#87ceff","#ffb27c","#b7ed85","#edabff","#8daaff","#ff9393"]
  const track=$("#track"),ladder=$("#ladder"),all=$("#all")
  const reduced=matchMedia("(prefers-reduced-motion: reduce)")
  const buttons=[],goals=[],lines=[]
  const opened=new Set()
  let current=-1,timer
  track.style.setProperty("--count",n)
  track.classList.toggle("dense",n>5)
  ladder.setAttribute("viewBox","0 0 "+(100*n)+" "+(100*paths[0].length))

  function element(parent,tag,text){
    const node=document.createElement(tag)
    node.textContent=text
    parent.append(node)
    return node
  }
  function color(node,i){
    node.style.setProperty("--color",colors[i])
  }
  function counter(){
    $("#tally").textContent=opened.size+" / "+n+"명 확인"
  }
  function reveal(i){
    if(opened.has(i))return
    const {name,slot,result}=assignments[i]
    const goal=goals[slot-1],button=buttons[i]
    goal.textContent=result
    goal.classList.add("open")
    color(goal,i)
    button.classList.add("open")
    element(button.querySelector("div"),"strong",result)
    button.setAttribute("aria-label",name+", "+slot+"번 칸, "+result)
    opened.add(i)
    counter()
    if(opened.size===n){
      all.disabled=true
      all.textContent="확인 완료"
      send("complete")
    }
  }

  let trace=document.createElementNS(ladder.namespaceURI,"path")
  trace.setAttribute("pathLength","1")
  trace.classList.add("trace")
  function finish(){
    clearTimeout(timer)
    trace.classList.remove("moving")
    if(current<0||!track.isConnected)return
    reveal(current)
  }
  function follow(i){
    if(trace.classList.contains("moving")){
      if(i===current)return
      finish()
    }
    if(current>=0)buttons[current].classList.remove("selected")
    current=i
    buttons[i].classList.add("selected")
    // 연속해서 다른 참가자를 누른 경우 새 선의 애니메이션은 출발점부터 시작한다.
    const next=trace.cloneNode(false)
    trace.replaceWith(next)
    trace=next
    color(trace,i)
    trace.setAttribute("d",lines[i])
    if(reduced.matches)return finish()
    trace.classList.add("moving")
    timer=setTimeout(finish,1250)
  }
  window.addEventListener("pagehide",()=>clearTimeout(timer),{once:true})
  all.onclick=()=>{
    finish()
    assignments.forEach((_,i)=>reveal(i))
  }

  // 한 경로는 같은 줄에서 옆 칸으로 한 번만 움직인다. 바탕과 강조선에 같은 좌표를 쓴다.
  assignments.forEach(({name},i)=>{
    const path=paths[i]
    let d="M"+(100*i+50)+" 0"
    for(let row=1;row<path.length;row++){
      if(path[row]!==path[row-1])d+="V"+(100*row)+"H"+(100*path[row]+50)
    }
    d+="V"+(100*path.length)
    lines.push(d)
    const line=document.createElementNS(ladder.namespaceURI,"path")
    line.setAttribute("d",d)
    ladder.append(line)
    const origin=element($("#starts"),"label",name)
    color(origin,i)
    goals.push(element($("#goals"),"span","?"))
    const button=element($("#players"),"button","")
    button.id="player-"+i
    origin.htmlFor=button.id
    button.className="player"
    color(button,i)
    element(button,"span",named?i+1:"").className=named?"dot":"dot face"
    const label=element(button,"div","")
    element(label,"span",name)
    button.setAttribute("aria-label",name)
    button.onclick=()=>follow(i)
    buttons.push(button)
  })
  counter()
  ladder.append(trace)
  $("#setup").remove()
  $("#board").hidden=false
  window.scrollTo(0,0)
  return true
}
return {play,stop}
`,G={body:B,style:q+F,script:H+W};var b={kind:"cancelled"},K="Cutz \uC0AC\uB2E4\uB9AC \uD0C0\uAE30";async function X(){let e=String(d.count),t=d.result,r=d.rest,o="\uC778\uC6D0(2~10) \uB610\uB294 \uC774\uB984\uC744 \uC785\uB825\uD558\uC138\uC694. \uC774\uB984\uACFC \uACB0\uACFC\uB294 \uC27C\uD45C\uB85C \uAD6C\uBD84\uD558\uACE0 \uB0A8\uC740 \uCE78\uC740 \uB9C8\uC9C0\uB9C9 \uBB38\uAD6C\uB85C \uCC44\uC6CC\uC694.",n="";for(;;){let i=await E(K,[{label:"\uC778\uC6D0 \uB610\uB294 \uC774\uB984",value:e},{label:"\uACB0\uACFC",value:t},{label:"\uB098\uBA38\uC9C0",value:r}],"\uC2DC\uC791",n?n+`
`+o:o);if(!i)return null;e=i[0].trim(),t=i[1].trim(),r=i[2].trim();let s=/^(?:[2-9]|10)$/.test(e)?Array.from({length:Number(e)},(c,l)=>l+1+"\uBC88"):m(e),a=m(t);if(n=g(s),!n)if(a.length>s.length)n="\uACB0\uACFC \uC218\uAC00 \uCC38\uAC00\uC790\uBCF4\uB2E4 \uB9CE\uC544\uC694.";else if(a.includes("")||a.length<s.length&&!r)n="\uBE48 \uACB0\uACFC\uB97C \uC785\uB825\uD574 \uC8FC\uC138\uC694.";else{for(;a.length<s.length;)a.push(r);return{names:s,results:a}}}}var _=({name:e,slot:t,result:r})=>e+" \xB7 "+t+"\uBC88 \uCE78 \xB7 "+r;async function Q(e){let t=e.slice(),r=[];for(;t.length;){let o=await D("\uC0AC\uB2E4\uB9AC \uD0C0\uAE30",r.join(`
`)||"\uCC38\uAC00\uC790\uB97C \uC120\uD0DD\uD558\uC138\uC694.",[...t.map(n=>n.name),"\uC804\uCCB4 \uD655\uC778"],"\uD310 \uCDE8\uC18C");if(o<0)return b;if(o===t.length)break;r.push(_(t.splice(o,1)[0]))}return await C("\uC804\uCCB4 \uACB0\uACFC",e.map(_).join(`
`)),{kind:"done"}}var Y={open:()=>M(G),basicInput:X,basicResults:Q};async function J(e,t=Y){let r,o;try{r=await t.open(),o=await r.next()}catch{await r?.close().catch(()=>{}),r=void 0,o=await t.basicInput()}try{if(!L(o))return b;let n=await e.execute(o,{kind:"submit",sequence:1});if(!n.ok)return await r?.call("stop",n.error.message).catch(()=>{}),{kind:"failed",error:n.error};let{assignments:i}=n.data;if(r){let s=I(i.map(c=>c.slot)),a=await r.call("play",i,s).catch(()=>!1);if(a===null)return b;if(a===!0)return await r.next().catch(()=>null)==="complete"?{kind:"done"}:b;await r.call("stop","\uD654\uBA74\uC744 \uB2EB\uC73C\uBA74 \uAE30\uBCF8 \uBA54\uB274\uC5D0\uC11C \uAC19\uC740 \uD310\uC744 \uD655\uC778\uD560 \uC218 \uC788\uC5B4\uC694.").catch(()=>{})}return await r?.close().catch(()=>{}),r=void 0,await t.basicResults(i)}finally{await r?.close().catch(()=>{})}}var V=k({validate:z,run({names:e,results:t},r){let o=e.map((n,i)=>i+1);for(let n=o.length-1;n>0;n--){let i=$(r,n+1),s=o[n];o[n]=o[i],o[i]=s}return{assignments:e.map((n,i)=>({name:n,slot:o[i],result:t[o[i]-1]}))}},interactive:J});module.exports=V;
})();
