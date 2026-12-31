(() => {
function l(t,e,n){return typeof t=="number"&&Number.isSafeInteger(t)&&t>=e&&t<=n}function f(t,e){if(!l(e,1,Number.MAX_SAFE_INTEGER))throw Error("\uC120\uD0DD\uD560 \uD56D\uBAA9\uC774 \uC5C6\uC2B5\uB2C8\uB2E4.");return Math.floor(t.random()*e)}function g(t){return Object.freeze(t)}function b(t,e){return Object.keys(t).length===e.length&&e.every(n=>Object.prototype.hasOwnProperty.call(t,n))}function d(t){let{count:e,winners:n}=t;return!b(t,["count","winners"])||!l(e,2,20)||!l(n,1,e-1)?{ok:!1}:{ok:!0,value:{count:e,winners:n}}}function c(t){return t.number+"\uBC88 "+t.result}function u(t,e){let n=new Alert;return n.title=t,n.message=e,n}function h(t,e,n,r="\uCDE8\uC18C"){let o=u(t,e);for(let a of n)o.addAction(a);return o.addCancelAction(r),o.presentSheet()}async function y(t,e,n){let r=u(t,e);return r.addAction("\uD655\uC778"),n&&r.addAction(n),await r.presentAlert()===1&&!!n}async function x(t,e,n,r=""){let o=u(t,r);for(let{label:a,value:i}of e)o.addTextField(a,i);return o.addAction(n),o.addCancelAction("\uCDE8\uC18C"),await o.presentAlert()!==0?null:e.map((a,i)=>o.textFieldValue(i))}async function k(t){if(typeof Timer>"u")return t();let e,n=new Promise((r,o)=>{e=Timer.schedule(5e3,!1,()=>o(new Error("\uD654\uBA74 \uC900\uBE44 \uC2DC\uAC04 \uCD08\uACFC")))});try{return await Promise.race([t(),n])}finally{e?.invalidate()}}function w(t,e,n){let r="cutz-action://local/"+UUID.string().toLowerCase()+"/",o=!1,a=e.map((i,s)=>r+s);return t.shouldAllowRequest=({url:i})=>{let s=a.indexOf(i);return!o&&s>=0&&(o=!0,n(s)),i==="about:blank"||i.startsWith("data:image/")},a}function m(t){return JSON.stringify(t).replace(/</g,"\\u003c")}function v(t,e=!0){return`<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${e?"img-src data:; ":""}style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>${t.style}</style></head><body>${t.body}
<script>${t.script}</script></body></html>`}async function L(t){let e=!1;try{let n=new WebView,[r]=w(n,["complete"],()=>{e=!0}),o=v({style:t.style,body:t.body,script:`
document.currentScript.remove()
window.addEventListener("pagehide",()=>document.body.replaceChildren(),{once:true})
;((data,complete)=>{
${t.script}
})(${m(t.data)},()=>{
  const link=document.createElement("a")
  link.hidden=true
  link.href=${m(r)}
  document.body.append(link)
  link.click()
  link.remove()
})
document.documentElement.dataset.ready="1"
`});return await k(async()=>{if(await n.loadHTML(o),await n.evaluateJavaScript('document.documentElement.dataset.ready==="1"',!1)!==!0)throw Error("\uD654\uBA74 \uC900\uBE44 \uC2E4\uD328")}),await n.present(!1),e?"completed":"closed"}catch{return e?"completed":"unavailable"}}var M="#007AFF",A="#0062CC";var p="#BDD3F2",C="radial-gradient(ellipse at 46% 0%,#164D96,transparent 72%),linear-gradient(150deg,#0B244A,#061022)";function I(t){return L({body:P,style:E,script:T,data:t})}var P=`
<main>
  <header>
    <div><h1>\uC81C\uBE44 \uBF51\uAE30</h1><p id="players"></p></div>
    <span id="count"></span>
  </header>
  <section id="cards" aria-label="\uC81C\uBE44"></section>
  <footer>
    <button type="button" id="all">\uC804\uCCB4 \uD655\uC778</button>
    <span role="status" class="sr"></span>
  </footer>
</main>
<template id="ticket">
  <button type="button" class="card">
    <span class="back" aria-hidden="true">
      <svg viewBox="0 0 120 160" fill="none" aria-hidden="true">
        <g stroke="currentColor" stroke-width="1.1">
          <path d="M19 8H101Q101 19 112 19V141Q101 141 101 152H19Q19 141 8 141V19Q19 19 19 8Z"/>
          <path d="M27 17H45L60 32L75 17H93M27 143H45L60 128L75 143H93" opacity=".55"/>
          <path d="M60 29L103 80L60 131L17 80Z" opacity=".85"/>
          <circle cx="60" cy="80" r="38" stroke-dasharray="1 3"/>
          <circle cx="60" cy="80" r="33"/>
          <circle cx="60" cy="80" r="29" fill="#082c6a" fill-opacity=".82"/>
        </g>
        <path fill="currentColor" d="M60 12l2 6 5 2-5 2-2 6-2-6-5-2 5-2zM60 132l2 6 5 2-5 2-2 6-2-6-5-2 5-2zM23 30l3 5-3 5-3-5zM97 30l3 5-3 5-3-5zM23 120l3 5-3 5-3-5zM97 120l3 5-3 5-3-5z"/>
      </svg>
      <b></b>
    </span>
  </button>
</template>
<template id="face">
  <span class="face" aria-hidden="true">
    <small></small>
    <svg class="hit" viewBox="0 0 100 80" aria-hidden="true">
      <path fill="#bc6414" d="M50 7L61 30L87 34L68 52L73 77L50 65L27 77L32 52L13 34L39 30Z"/>
      <path fill="#f59c20" stroke="#ad570e" stroke-width="2.6" stroke-linejoin="round" d="M50 3L61 26L87 30L68 48L73 73L50 61L27 73L32 48L13 30L39 26Z"/>
      <path fill="#fff4a7" d="M50 7L50 42L40 27ZM19 32L50 42L33 46ZM70 68L50 42L51 59Z"/>
      <path fill="#d7780a" d="M50 42L60 27L81 31ZM50 42L30 68L34 49Z"/>
      <path fill="#a65216" d="M17 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2ZM86 50l2 7 7 2-7 2-2 7-2-7-7-2 7-2ZM78 5l1 4 4 1-4 1-1 4-1-4-4-1 4-1Z"/>
    </svg>
    <svg class="miss" viewBox="0 0 100 80" fill="none" aria-hidden="true">
      <circle cx="50" cy="40" r="31" stroke="#a0b4d2" stroke-width="3" stroke-dasharray="3 5"/>
      <path d="M37 27L63 53M63 27L37 53" stroke="#7189ad" stroke-width="10" stroke-linecap="round"/>
    </svg>
    <strong></strong>
  </span>
</template>`,E=`
*{box-sizing:border-box}
body{margin:0;color:#f7faff;background:${C};
  font:16px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif}
main{height:100vh;height:100dvh;min-height:300px;max-width:800px;margin:auto;
  display:grid;grid-template-rows:auto minmax(0,1fr) auto;
  --pad:clamp(16px,5vw,32px);gap:clamp(12px,3vh,30px);
  padding:max(20px,env(safe-area-inset-top)) max(var(--pad),env(safe-area-inset-right))
    max(18px,env(safe-area-inset-bottom)) max(var(--pad),env(safe-area-inset-left))}
header{display:flex;align-items:center;justify-content:space-between}
h1{margin:0;letter-spacing:-.03em;font-size:clamp(24px,6vw,31px);font-weight:700}
p{margin:5px 0 0;color:${p};font-weight:500;letter-spacing:-.02em}
#count{font-size:17px;font-weight:600;color:${p};font-variant-numeric:tabular-nums}
#count b{font-size:24px;color:white}
#cards{display:flex;align-content:center;justify-content:center;flex-wrap:wrap;gap:var(--gap);
  min-height:0;min-width:0;align-self:stretch;--gap:clamp(8px,2.8vmin,18px)}
button{appearance:none;padding:0;cursor:pointer;font:inherit;touch-action:manipulation;
  border:0;background:none;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}
button:focus-visible{outline:3px solid white;outline-offset:3px}
button:disabled{opacity:1;cursor:default}
.card{position:relative;width:var(--width);height:var(--height);perspective:650px;
  font-size:var(--unit);border-radius:.115em;flex:none;isolation:isolate}
.card:enabled:active{transform:scale(.96)}
.back,.face{position:absolute;inset:0;border-radius:inherit;display:grid;place-items:center;
  box-shadow:0 .028em 0 #020e2780,0 .06em .1em #03112b66;pointer-events:none}
.back{color:#c4e2ff;border:1.5px solid #94c9ff;
  background:repeating-linear-gradient(45deg,#ffffff08 0 1px,transparent 1px .055em),
    repeating-linear-gradient(-45deg,#ffffff08 0 1px,transparent 1px .055em),
    linear-gradient(145deg,#2476db,#11499e 72%,#10387c)}
.back svg{position:absolute;width:100%;height:100%}
.back b{position:relative;color:white;font:700 .3em/1 Georgia,"Times New Roman",serif;letter-spacing:-.045em;
  padding-right:.04em;font-variant-numeric:lining-nums}
.face{color:#3d5578;background:linear-gradient(150deg,#f9fcff,#ccdbf0);
  grid-template-rows:1fr 1.8fr 1.3fr;padding:.1em 0;box-shadow:inset 0 0 0 1px #fff9,0 .05em .09em #020e2755}
.face::after{position:absolute;content:"";inset:.055em;border-radius:.07em;border:1px solid #4767952e}
.face small{font-size:max(11px,.135em);font-weight:650}
.face strong{font-size:max(16px,.235em);letter-spacing:-.04em;line-height:1.05}
.face svg{width:56%;height:100%;min-height:0}
.win .face{background:linear-gradient(140deg,#fff6c7,#ffe28b 60%,#fbc957);color:#743410}
.win .face::after{border-color:#bd711964}
.win .miss,.card:not(.win) .hit{display:none}
.card:disabled .back{visibility:hidden;animation:fold .17s ease-in var(--delay,0ms) backwards}
.face{animation:unfold .23s ease-out calc(.17s + var(--delay,0ms)) backwards}
@keyframes fold{from{visibility:visible;transform:rotateY(0)}to{visibility:visible;transform:rotateY(90deg)}}
@keyframes unfold{from{visibility:hidden;transform:rotateY(-90deg)}to{visibility:visible;transform:rotateY(0)}}
#all{display:block;width:100%;max-width:500px;height:54px;margin:auto;border-radius:16px;background:${M};
  font-weight:700;font-size:19px;letter-spacing:-.025em;color:white}
#all:enabled:active{background:${A}}
#all:disabled{background:#ffffff10;color:${p}}
.sr{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
@media(max-height:520px){
  main{gap:10px;padding-block:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-bottom))}
  header div{display:flex;align-items:baseline;gap:12px}
  h1,#count b{font-size:20px}p,#count{font-size:14px;margin:0}#all{height:44px}
}
@media(prefers-reduced-motion:reduce){
  .card:disabled .back,.face{animation:none}.card:enabled:active{transform:none}
}`,T=`
const deck=document.getElementById("cards")
const all=document.getElementById("all")
const status=document.querySelector("[role=status]")
const count=document.getElementById("count")
const total=data.length
const winners=data.filter(ticket=>ticket.result==="\uB2F9\uCCA8").length
document.getElementById("players").textContent=total+"\uBA85 \uC911 "+winners+"\uBA85 \uB2F9\uCCA8"
const tally=document.createElement("b")
count.append(tally," / "+total)
let opened=0
function updateCount(){
  tally.textContent=String(opened)
  count.setAttribute("aria-label",total+"\uC7A5 \uC911 "+opened+"\uC7A5 \uD655\uC778")
}
updateCount()

// \uCE74\uB4DC \uBE44\uC728\uC744 \uACE0\uC815\uD558\uACE0 \uAC00\uB85C\xB7\uC138\uB85C \uACF5\uAC04\uC5D0 \uAC00\uC7A5 \uD06C\uAC8C \uB4E4\uC5B4\uAC00\uB294 \uC5F4 \uC218\uB97C \uACE0\uB978\uB2E4.
function layout(){
  const gap=parseFloat(getComputedStyle(deck).columnGap)
  const {width,height}=deck.getBoundingClientRect()
  let size=0
  for(let cols=2;cols<=total;cols++){
    const rows=Math.ceil(total/cols)
    const w=(width-(cols-1)*gap)/cols
    const h=(height-(rows-1)*gap)/rows
    size=Math.max(size,Math.min(w,h*3/4))
  }
  const unit=Math.min(224,Math.max(44,Math.floor(size)))
  deck.style.setProperty("--width",unit+"px")
  deck.style.setProperty("--height",Math.floor(unit*4/3)+"px")
  deck.style.setProperty("--unit",Math.min(unit,180)+"px")
}
layout()
const observer=new ResizeObserver(layout)
observer.observe(deck)
window.addEventListener("pagehide",()=>observer.disconnect(),{once:true})

function openCard(card,ticket,delay){
  if(card.disabled)return
  card.disabled=true
  card.style.setProperty("--delay",delay+"ms")
  const face=document.getElementById("face").content.firstElementChild.cloneNode(true)
  face.querySelector("small").textContent=ticket.number+"\uBC88"
  face.querySelector("strong").textContent=ticket.result
  card.classList.toggle("win",ticket.result==="\uB2F9\uCCA8")
  card.setAttribute("aria-label",ticket.number+"\uBC88 "+ticket.result)
  card.append(face)
  opened++
  updateCount()
  if(opened===total){
    all.disabled=true
    all.textContent="\uD655\uC778 \uC644\uB8CC"
    complete()
  }
}

data.forEach(ticket=>{
  const card=document.getElementById("ticket").content.firstElementChild.cloneNode(true)
  card.setAttribute("aria-label",ticket.number+"\uBC88 \uC81C\uBE44")
  card.querySelector("b").textContent=ticket.number
  card.onclick=()=>{
    openCard(card,ticket,0)
    status.textContent=ticket.number+"\uBC88 "+ticket.result
  }
  deck.append(card)
})
all.onclick=()=>{
  let delay=0
  Array.from(deck.children).forEach((card,index)=>{
    if(card.disabled)return
    openCard(card,data[index],delay)
    delay+=Math.min(55,300/total)
  })
  status.textContent="\uC804\uCCB4 \uD655\uC778 \uC644\uB8CC. "+data.filter(t=>t.result==="\uB2F9\uCCA8").map(t=>t.number+"\uBC88").join(", ")+" \uB2F9\uCCA8"
}`;var D={board:I,async ask(t){let e=String(t.count),n=String(t.winners),r="\uCCAB \uCE78\uC5D0 \uC778\uC6D0(2~20\uBA85), \uB458\uC9F8 \uCE78\uC5D0 \uB2F9\uCCA8 \uC218(1\uBA85 \uC774\uC0C1, \uC778\uC6D0 \uBBF8\uB9CC)\uB97C \uC815\uC218\uB85C \uC785\uB825\uD558\uC138\uC694.",o=r;for(;;){let a=await x("Cutz \uC81C\uBE44 \uBF51\uAE30",[{label:"\uC778\uC6D0",value:e},{label:"\uB2F9\uCCA8 \uC218",value:n}],"\uC81C\uBE44 \uC11E\uAE30",o);if(!a)return null;if(e=a[0].trim(),n=a[1].trim(),/^\d+$/.test(e)&&/^\d+$/.test(n)){let i=d({count:Number(e),winners:Number(n)});if(i.ok)return i.value}o=`\uC785\uB825\uAC12\uC744 \uD655\uC778\uD558\uC138\uC694.
`+r}},async pick(t,e){let n=await h("\uC81C\uBE44 \uBF51\uAE30",e.length?e.map(c).join(`
`):"\uBC88\uD638\uB97C \uACE0\uB974\uC138\uC694.",[...t.map(r=>r+"\uBC88"),"\uC804\uCCB4 \uD655\uC778"],"\uD310 \uCDE8\uC18C");return n===t.length?"all":t[n]??"cancel"},async showAll(t){await y("\uC804\uCCB4 \uACB0\uACFC",t.map(c).join(`
`))}};async function S(t,e=D){let n=await e.ask({count:3,winners:1});if(!n)return{kind:"cancelled"};let r=await t.execute(n,{kind:"submit",sequence:1});if(!r.ok)return{kind:"failed",error:r.error};let{tickets:o}=r.data,a=await e.board(o);if(a==="completed")return{kind:"done"};if(a==="closed")return{kind:"cancelled"};let i=new Set(o.map(s=>s.number));for(;i.size>0;){let s=await e.pick([...i],o.filter(B=>!i.has(B.number)));if(s==="cancel")return{kind:"cancelled"};if(s==="all")break;i.delete(s)}return await e.showAll(o),{kind:"done"}}var z=g({validate:d,run({count:t,winners:e},n){let r=Array.from({length:t},(a,i)=>i<e?"\uB2F9\uCCA8":"\uAF5D");for(let a=t-1;a>0;a--){let i=f(n,a+1),s=r[a];r[a]=r[i],r[i]=s}let o=r.map((a,i)=>({number:i+1,result:a}));return{tickets:o,text:o.map(c).join(", ")}},interactive:S});module.exports=z;
})();
