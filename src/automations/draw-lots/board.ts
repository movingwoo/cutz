import { presentLocalPage } from "../../sdk/ui/page.ts"
import { deepBlue, primaryBlue, screenBackground, secondaryText } from "../../sdk/ui/theme.ts"
import type { Ticket } from "./rules.ts"

export function presentBoard(tickets: Ticket[]) {
  return presentLocalPage({ body, style, script, data: tickets })
}

const body = `
<main>
  <header>
    <div><h1>제비 뽑기</h1><p id="players"></p></div>
    <span id="count"></span>
  </header>
  <section id="cards" aria-label="제비"></section>
  <footer>
    <button type="button" id="all">전체 확인</button>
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
</template>`

const style = `
*{box-sizing:border-box}
body{margin:0;color:#f7faff;background:${screenBackground};
  font:16px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif}
main{height:100vh;height:100dvh;min-height:300px;max-width:800px;margin:auto;
  display:grid;grid-template-rows:auto minmax(0,1fr) auto;
  --pad:clamp(16px,5vw,32px);gap:clamp(12px,3vh,30px);
  padding:max(20px,env(safe-area-inset-top)) max(var(--pad),env(safe-area-inset-right))
    max(18px,env(safe-area-inset-bottom)) max(var(--pad),env(safe-area-inset-left))}
header{display:flex;align-items:center;justify-content:space-between}
h1{margin:0;letter-spacing:-.03em;font-size:clamp(24px,6vw,31px);font-weight:700}
p{margin:5px 0 0;color:${secondaryText};font-weight:500;letter-spacing:-.02em}
#count{font-size:17px;font-weight:600;color:${secondaryText};font-variant-numeric:tabular-nums}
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
#all{display:block;width:100%;max-width:500px;height:54px;margin:auto;border-radius:16px;background:${primaryBlue};
  font-weight:700;font-size:19px;letter-spacing:-.025em;color:white}
#all:enabled:active{background:${deepBlue}}
#all:disabled{background:#ffffff10;color:${secondaryText}}
.sr{position:absolute;clip-path:inset(50%);width:1px;height:1px;overflow:hidden}
@media(max-height:520px){
  main{gap:10px;padding-block:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-bottom))}
  header div{display:flex;align-items:baseline;gap:12px}
  h1,#count b{font-size:20px}p,#count{font-size:14px;margin:0}#all{height:44px}
}
@media(prefers-reduced-motion:reduce){
  .card:disabled .back,.face{animation:none}.card:enabled:active{transform:none}
}`

const script = `
const deck=document.getElementById("cards")
const all=document.getElementById("all")
const status=document.querySelector("[role=status]")
const count=document.getElementById("count")
const total=data.length
const winners=data.filter(ticket=>ticket.result==="당첨").length
document.getElementById("players").textContent=total+"명 중 "+winners+"명 당첨"
const tally=document.createElement("b")
count.append(tally," / "+total)
let opened=0
function updateCount(){
  tally.textContent=String(opened)
  count.setAttribute("aria-label",total+"장 중 "+opened+"장 확인")
}
updateCount()

// 카드 비율을 고정하고 가로·세로 공간에 가장 크게 들어가는 열 수를 고른다.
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
  face.querySelector("small").textContent=ticket.number+"번"
  face.querySelector("strong").textContent=ticket.result
  card.classList.toggle("win",ticket.result==="당첨")
  card.setAttribute("aria-label",ticket.number+"번 "+ticket.result)
  card.append(face)
  opened++
  updateCount()
  if(opened===total){
    all.disabled=true
    all.textContent="확인 완료"
    complete()
  }
}

data.forEach(ticket=>{
  const card=document.getElementById("ticket").content.firstElementChild.cloneNode(true)
  card.setAttribute("aria-label",ticket.number+"번 제비")
  card.querySelector("b").textContent=ticket.number
  card.onclick=()=>{
    openCard(card,ticket,0)
    status.textContent=ticket.number+"번 "+ticket.result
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
  status.textContent="전체 확인 완료. "+data.filter(t=>t.result==="당첨").map(t=>t.number+"번").join(", ")+" 당첨"
}`
