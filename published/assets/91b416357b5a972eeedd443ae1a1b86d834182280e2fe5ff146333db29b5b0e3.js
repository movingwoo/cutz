(() => {
function D(e){return Object.freeze(e)}function M(e){if(!e||typeof e!="object"||Array.isArray(e))return!1;let t=Object.getPrototypeOf(e);return t===null||Object.getPrototypeOf(t)===null&&t.constructor?.name==="Object"}function z(e,t=new Set){if(e===null||typeof e=="string"||typeof e=="boolean")return!0;if(typeof e=="number")return Number.isFinite(e);if(!M(e)&&!Array.isArray(e)||t.has(e)||Object.getOwnPropertySymbols(e).length)return!1;let n=Object.keys(e);if(Array.isArray(e)&&(e.length!==n.length||n.some((r,s)=>r!==String(s)))||Object.getOwnPropertyNames(e).length!==n.length+Number(Array.isArray(e)))return!1;t.add(e);let i=n.every(r=>z(Object.getOwnPropertyDescriptor(e,r)?.value,t));return t.delete(e),i}var q=e=>M(e)&&z(e);function A(e,t){return Object.keys(e).length===t.length&&t.every(n=>Object.prototype.hasOwnProperty.call(e,n))}function P(e,t){let n=Array.from({length:e},(i,r)=>r+1);return t==="reverse"?n.reverse():t==="pingpong"?n.concat(n.slice(1,-1).reverse()):n}function H(e,t){let n=new Alert;return n.title=e,n.message=t,n}async function j(e,t,n){let i=H(e,t);return i.addAction("\uD655\uC778"),n&&i.addAction(n),await i.presentAlert()===1&&!!n}async function $(e){if(typeof Timer>"u")return e();let t,n=new Promise((i,r)=>{t=Timer.schedule(5e3,!1,()=>r(new Error("\uD654\uBA74 \uC900\uBE44 \uC2DC\uAC04 \uCD08\uACFC")))});try{return await Promise.race([e(),n])}finally{t?.invalidate()}}function B(e,t,n){let i="cutz-action://local/"+UUID.string().toLowerCase()+"/",r=!1,s=t.map((a,l)=>i+l);return e.shouldAllowRequest=({url:a})=>{let l=s.indexOf(a);return!r&&l>=0&&(r=!0,n(l)),a==="about:blank"||a.startsWith("data:image/")},s}function k(e){return JSON.stringify(e).replace(/</g,"\\u003c")}async function G(e){let t=new WebView;function n(){let p="",d=new Promise(o=>{p=B(t,["read"],()=>o(!0))[0]});return{url:p,ready:d}}let i=n(),r=`<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>${e.style}</style></head><body>${e.body}
<script>
document.currentScript.remove()
let url=${k(i.url)}, pending
function send(value){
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
  url=next
  const {value,resolve}=pending
  pending=undefined
  resolve()
  return value
}
function dispose(){
  pending=undefined
  editor=undefined
  document.body.replaceChildren()
}
window.addEventListener("pagehide",dispose,{once:true})
let editor=(()=>{
${e.script}
})()
</script></body></html>`;await $(async()=>{if(e.shareFiles){let p="https://"+UUID.string().toLowerCase()+".invalid/",d=t.shouldAllowRequest,o=!0;t.shouldAllowRequest=c=>!o||c.url!==p?d(c):(o=!1,!0),await t.loadHTML(r,p),t.shouldAllowRequest=d}else await t.loadHTML(r);if(await t.evaluateJavaScript('typeof editor==="object" && !!editor',!1)!==!0)throw Error("\uD654\uBA74 \uC900\uBE44 \uC2E4\uD328")});let s,a=!1;function l(p){return!s||a?Promise.resolve(null):Promise.race([s,t.evaluateJavaScript(p,!1)])}return{call(p,...d){let o=`editor[${k(p)}](...${k(d)})`;return s?l(o):$(()=>t.evaluateJavaScript(`Promise.resolve().then(()=>${o}).then(completion,()=>completion(null))`,!0))},async next(){return s??(s=t.present(e.fullscreen??!1).then(()=>(a=!0,null))),!await Promise.race([s,i.ready])||a?null:(i=n(),l(`take(${k(i.url)})`))},async close(){await s}}}function E(e){let t=o=>e[o]>>3<<10|e[o+1]>>3<<5|e[o+2]>>3,n=new Uint32Array(32768),i=new Uint32Array(32768*3),r=[];for(let o=0;o<e.length;o+=4){if(e[o]+e[o+1]+e[o+2]===765)continue;let c=t(o);n[c]++||r.push(c);for(let h=0;h<3;h++)i[3*c+h]+=e[o+h]}function s(o){let c=[31,31,31],h=[0,0,0],b=0;for(let u of o){b+=n[u];for(let g=0;g<3;g++){let v=u>>5*g&31;c[g]=Math.min(c[g],v),h[g]=Math.max(h[g],v)}}let m=h.map((u,g)=>u-c[g]),f=Math.max(...m),w=m.indexOf(f);return{keys:o,weight:b,score:b*f*f,shift:5*w,middle:c[w]+f/2}}let a=r.length?[s(r)]:[];for(;a.length&&a.length<255;){let o=0;for(let u=1;u<a.length;u++)a[u].score>a[o].score&&(o=u);let{keys:c,score:h,shift:b,middle:m}=a[o];if(!h)break;let f=[],w=[];for(let u of c)((u>>b&31)<m?f:w).push(u);a[o]=s(f),a.push(s(w))}let l=new Uint8Array(256*3),p=new Uint8Array(32768);l.fill(255,0,3),a.forEach(({keys:o,weight:c},h)=>{let b=[0,0,0];for(let m of o){p[m]=h+1;for(let f=0;f<3;f++)b[f]+=i[3*m+f]}for(let m=0;m<3;m++)l[3*(h+1)+m]=Math.round(b[m]/c)});let d=new Uint8Array(e.length/4);for(let o=0,c=0;o<d.length;o++,c+=4)e[c]+e[c+1]+e[c+2]!==765&&(d[o]=p[t(c)]);return{pixels:d,palette:l}}function U(e,t,n,i){let r=new Uint8Array(1024+n.length*2);r.set([44,0,0,0,0,e,e>>8,t,t>>8,135]),r.set(i,10);let s=10+i.length;r[s++]=8;let a=s++,l=0,p=0,d=9;function o(u){s-a===256&&(r[a]=255,a=s++),r[s++]=u}function c(u){for(p|=u<<l,l+=d;l>=8;)o(p),p>>>=8,l-=8}let h=new Map,b=256,m=257,f=258,w=n[0];c(b);for(let u=1;u<n.length;u++){let g=w*256+n[u],v=h.get(g);if(v!==void 0){w=v;continue}c(w),f===1<<d&&d<12&&d++,f<4096?h.set(g,f++):(c(b),h.clear(),f=258,d=9),w=n[u]}return c(w),f===1<<d&&d<12&&d++,c(m),l&&o(p),r[a]=s-a-1,r[s++]=0,r.slice(0,s)}function O(e,t,n,i,r){let s=d=>Uint8Array.from(d,o=>o.charCodeAt(0)),a=[s("GIF89a"),new Uint8Array([e,e>>8,t,t>>8,112,0,0,33,255,11]),s("NETSCAPE2.0"),new Uint8Array([3,1,0,0,0])],l=Math.round(r*100),p=new Uint8Array([33,249,4,4,l,l>>8,0,0]);for(let d of i)a.push(p,n[d-1]);return a.push(new Uint8Array([59])),a}var N="#0062CC",I="#75BBFF",C="#BDD3F2",T="radial-gradient(ellipse at 46% 0%,#164D96,transparent 72%),linear-gradient(150deg,#0B244A,#061022)";function R(e){return`
<main>
  <section id="start"${e?" hidden":""}>
    <svg class="icon" viewBox="0 0 108 96" aria-hidden="true">
      <rect x="10" y="18" width="75" height="58" rx="13" fill="#2a69d1" transform="rotate(-14 48 48)"/>
      <rect x="19" y="18" width="75" height="58" rx="12" fill="#97d8ff" stroke="#e0f5ff" stroke-width="3"/>
      <circle cx="72" cy="34" r="7" fill="#fff5bb"/>
      <path d="M21 57 40 37 73 74H31Q21 74 21 63" fill="#368cff"/>
      <path d="M33 74 63 45 92 66Q91 74 82 74" fill="#105ac7"/>
      <circle cx="86" cy="71" r="19" fill="#f3fbff"/>
      <path d="M81 62 95 71 81 80Z" fill="#0754c7" stroke="#0754c7" stroke-linejoin="round" stroke-width="2"/>
    </svg>
    <h1>GIF \uB9CC\uB4E4\uAE30</h1>
    <p id="problem" role="alert" hidden></p>
    <button class="primary" id="choose">\uC0AC\uC9C4 \uC120\uD0DD</button>
    <button id="files">\uD30C\uC77C \uC571\uC5D0\uC11C \uC120\uD0DD</button>
  </section>
  <input id="picker" type="file" multiple accept="image/*" hidden>
  <section id="edit" hidden>
    <header><h1>GIF \uB9CC\uB4E4\uAE30</h1><button id="again">\uB2E4\uC2DC \uC120\uD0DD</button></header>
    <div id="viewer">
      <div id="stage"><canvas role="img" aria-label="GIF \uBBF8\uB9AC\uBCF4\uAE30"></canvas></div>
      <div class="row">
        <button id="play" aria-label="\uC77C\uC2DC \uC815\uC9C0">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h5v16H5zM14 4h5v16h-5z"/></svg>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3 21 12 6 21Z"/></svg>
        </button>
        <b id="count"></b><span id="summary"></span>
      </div>
    </div>
    <div id="controls">
      <div id="strip" role="group" aria-label="\uC0AC\uC9C4 \uC21C\uC11C"></div>
      <div class="row" id="reorder">
        <span id="hint">\uC0AC\uC9C4\uC744 \uB20C\uB7EC \uC21C\uC11C \uBCC0\uACBD</span>
        <button id="earlier" hidden>\uC55E\uC73C\uB85C</button><button id="later" hidden>\uB4A4\uB85C</button>
      </div>
      <div class="row"><label for="delay">\uD55C \uC7A5\uB2F9 \uD45C\uC2DC \uC2DC\uAC04</label><output for="delay"></output></div>
      <div class="row">
        <button id="minus" aria-label="0.1\uCD08 \uC904\uC774\uAE30">\u2212</button>
        <input id="delay" type="range" min="1" max="20" step="1" value="2">
        <button id="plus" aria-label="0.1\uCD08 \uB298\uB9AC\uAE30">+</button>
      </div>
      <div id="mode" role="group" aria-label="\uC7AC\uC0DD \uBC29\uD5A5">
        <button value="forward" aria-pressed="true">\uC815\uBC29\uD5A5</button>
        <button value="reverse" aria-pressed="false">\uC5ED\uBC29\uD5A5</button>
        <button value="pingpong" aria-pressed="false">\uC655\uBCF5</button>
      </div>
      <button id="save" class="primary">\uC0AC\uC9C4\uC5D0 \uC800\uC7A5</button>
    </div>
  </section>
  <section id="status" role="status"${e?"":" hidden"}>
    <h1>\uC0AC\uC9C4 \uBD88\uB7EC\uC624\uB294 \uC911</h1><p></p>
    <button id="share" class="primary" hidden>\uC0AC\uC9C4\uC5D0 \uC800\uC7A5</button>
    <img id="result" alt="\uC644\uC131\uB41C GIF" hidden>
  </section>
</main>`}var L=`
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:${T} fixed;color:#f8fbff;color-scheme:dark;
  font:16px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;
  font-variant-numeric:tabular-nums;letter-spacing:-.02em;word-break:keep-all}
main{height:100vh;height:100dvh;max-width:640px;margin:auto;--pad:clamp(14px,4.5vw,24px);
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
section{padding:var(--pad);display:flex;flex-direction:column;min-height:100%}
h1,p{margin:0}
h1{font-size:23px;letter-spacing:-.045em}
p{color:${C};line-height:1.5;margin:10px 0 18px}
button{appearance:none;cursor:pointer;touch-action:manipulation;font:inherit;font-weight:650;
  border:0;border-radius:13px;background:#94bdff23;color:#e2f1ff;min-height:44px;min-width:44px;padding:0 12px}
button:disabled{opacity:.32}
button:enabled:active{filter:brightness(.8)}
button:focus-visible,input:focus-visible{outline:2px solid white;outline-offset:1px}
.primary{background:${N};color:white;font-size:17px;min-height:50px;width:100%}
#start,#status{max-width:440px;margin:auto;text-align:center;justify-content:center}
#result{max-width:100%;max-height:60vh;align-self:center;object-fit:contain;-webkit-touch-callout:default}
#start h1{font-size:29px}
.icon{width:100px;margin:0 auto 18px}
#start button{margin-top:12px;min-height:50px}
#problem{color:#ffdda4;margin:0 0 6px}
#edit{height:100%;padding-top:6px}
header,.row,#mode,#strip{display:flex;align-items:center;gap:8px}
header{justify-content:space-between;margin-bottom:8px}
#again{font-size:15px;background:none;color:#cde8ff;padding:0 2px}
#viewer{flex:1;min-height:190px;display:flex;flex-direction:column}
#stage{flex:1;position:relative;background:#030e22;border-radius:16px;overflow:hidden}
#stage canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
#play{background:none;padding:0}
#play svg{width:24px;fill:#fff;vertical-align:middle}
#play:not(.paused) svg+svg,#play.paused svg:first-child{display:none}
#count{font-size:14px}
#summary,#hint{font-size:14px;color:${C}}
#summary,output{margin-left:auto}
#strip{overflow-x:auto;overscroll-behavior:contain;padding:3px 2px;scrollbar-width:none}
#strip button{position:relative;flex:none;width:58px;height:58px;padding:3px;background:#ffffff1c;border-radius:11px}
#strip canvas{display:block;width:100%;height:100%;border-radius:8px;object-fit:cover}
#strip button[aria-pressed=true]{background:${I}}
#strip b{position:absolute;bottom:5px;left:5px;background:#051328ce;color:white;
  font-size:12px;border-radius:6px;padding:2px 5px}
#reorder{min-height:46px;margin:0 0 12px;border-bottom:1px solid #b5dcff30}
#hint{flex:1}
#reorder button{background:none;font-size:15px;padding:0 6px;color:${I}}
label{font-weight:600}
output{font-size:20px;color:#a2d5ff;font-weight:700}
#delay{width:0;flex:1;height:44px;margin:0;accent-color:${I}}
#minus,#plus{font-size:23px;background:none;font-weight:500}
#mode{border-radius:13px;padding:3px;background:#ffffff13;gap:3px;margin:6px 0 16px}
#mode button{flex:1;background:transparent;border-radius:10px;padding:0 4px;font-size:15px}
#mode [aria-pressed=true]{background:#dbeeff;color:#093677}
@media(max-height:680px){
  #edit{padding-block:2px 10px}
  #mode{margin:2px 0 8px}
  #reorder{margin-bottom:6px}
  header{margin-bottom:4px}
}
@media(min-width:680px) and (orientation:landscape){
  main{max-width:1050px}
  #edit{display:grid;grid-template-columns:1fr minmax(295px,42%);grid-template-rows:auto 1fr;column-gap:var(--pad)}
  header{grid-column:1/-1}
  #viewer{min-width:0}
  #controls{align-self:center;min-width:0}
}
`;function J(e=0){return{script:String.raw`
const order=${P},quantize=${E},frame=${U},gifParts=${O}
const nativeCount=${e}, $=selector=>document.querySelector(selector)
const picker=$("#picker"),strip=$("#strip"),view=$("#stage canvas"),ctx=view.getContext("2d")
const delay=$("#delay"),play=$("#play"),earlier=$("#earlier"),later=$("#later"),save=$("#save")
const photos=[],shareButton=$("#share")
let gif
let mode="forward",sequence=[],step=0,playing=false,timer,preview,selected
function show(id){
  document.querySelectorAll("section").forEach(section=>section.hidden=section.id!==id)
}
function status(title,description=""){
  $("#status h1").textContent=title
  $("#status p").textContent=description
  show("status")
}
function stop(message){
  status(message,"저장한 파일이 없습니다. 화면을 닫아 주세요.")
  return true
}
function clear(){
  clearTimeout(timer)
  playing=false
  preview=selected=null
  strip.replaceChildren()
  for(const photo of photos)photo.thumb.width=0
  photos.length=0
}
window.addEventListener("pagehide",()=>{
  clear()
  gif=null
},{once:true})
function problem(text){
  clear()
  $("#problem").textContent=text
  $("#problem").hidden=false
  show("start")
}

function read(data){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onerror=reader.onabort=reject
    reader.onload=()=>resolve(reader.result)
    reader.readAsDataURL(data)
  })
}
async function decode(source){
  if(typeof source!=="string"&&typeof createImageBitmap==="function"){
    try{return await createImageBitmap(source)}catch{}
  }
  const image=new Image()
  image.src=typeof source==="string"?"data:image/png;base64,"+source:await read(source)
  await image.decode()
  return image
}
function canvas(width,height){
  const node=document.createElement("canvas")
  node.width=width
  node.height=height
  return node
}

// 원본 한 장만 디코딩하고 다음 장을 열기 전에 해제한다. 사진마다 색상 번호와 작은 썸네일만 보관한다.
async function add(source,total){
  status("사진 불러오는 중",(photos.length+1)+" / "+total+"장")
  const image=await decode(source)
  let reduced
  try{
    if(!strip.isConnected||!image.width||!image.height)throw Error()
    const ratio=Math.min(1,${480}/Math.max(image.width,image.height))
    const width=Math.max(1,Math.round(image.width*ratio)),height=Math.max(1,Math.round(image.height*ratio))
    reduced=canvas(width,height)
    const draw=reduced.getContext("2d",{willReadFrequently:true})
    draw.fillStyle="#fff"
    draw.fillRect(0,0,width,height)
    draw.imageSmoothingQuality="high"
    draw.drawImage(image,0,0,width,height)
    const thumb=canvas(96,96),side=Math.min(width,height)
    thumb.getContext("2d").drawImage(reduced,(width-side)/2,(height-side)/2,side,side,0,0,96,96)
    const {pixels,palette}=quantize(draw.getImageData(0,0,width,height).data)
    photos.push({pixels,palette,width,height,thumb})
  }finally{
    if(reduced)reduced.width=0
    if(image.close)image.close()
    else image.removeAttribute("src")
  }
}
async function choose(files){
  if(!files.length||picker.disabled)return
  if(files.length<2||files.length>${60})return problem("사진을 2~${60}장 선택하세요.")
  picker.disabled=true
  clear()
  try{
    for(const file of files)await add(file,files.length)
    start()
  }catch{
    if(strip.isConnected)problem((photos.length+1)+"번째 사진을 읽지 못했습니다. 다른 사진을 선택하세요.")
  }finally{
    picker.disabled=false
  }
}
// 문서 로딩 중에는 선택기를 열 수 없다. 화면이 표시된 뒤 호스트가 직접 호출하던 선택기를 이제 버튼을 누를 때만 연다.
$("#choose").onclick=$("#again").onclick=()=>picker.click()
picker.onchange=()=>{
  const files=Array.from(picker.files)
  picker.value=""
  choose(files)
}
$("#files").onclick=async()=>{
  status("파일 앱 준비 중")
  await send("files")
  status("이 화면을 닫아 주세요","파일 앱에서 사진을 여러 장 선택할 수 있습니다.")
}

function paint(){
  const i=sequence[step]-1,{pixels,palette}=photos[i],data=preview.data
  for(let p=0,j=0;p<pixels.length;p++,j+=4){
    const c=3*pixels[p]
    data[j]=palette[c]
    data[j+1]=palette[c+1]
    data[j+2]=palette[c+2]
    data[j+3]=255
  }
  ctx.putImageData(preview,0,0)
  $("#count").textContent=(i+1)+" / "+photos.length
  selected?.setAttribute("aria-pressed","false")
  selected=strip.children[i]
  selected.setAttribute("aria-pressed","true")
  if(!playing){
    earlier.disabled=i===0
    later.disabled=i===photos.length-1
    $("#hint").textContent=(i+1)+"번 사진 이동"
    selected.scrollIntoView({block:"nearest",inline:"nearest"})
  }
}
function schedule(){
  clearTimeout(timer)
  if(playing&&!document.hidden)timer=setTimeout(()=>{
    step=(step+1)%sequence.length
    paint()
    schedule()
  },delay.valueAsNumber*100)
}
function playback(on){
  playing=on
  play.setAttribute("aria-label",on?"일시 정지":"재생")
  play.classList.toggle("paused",!on)
  earlier.hidden=later.hidden=on
  if(on)$("#hint").textContent="사진을 눌러 순서 변경"
  paint()
  schedule()
}
function timing(){
  const time=delay.valueAsNumber
  $("#minus").disabled=time===1
  $("#plus").disabled=time===20
  $("output").textContent=(time/10).toFixed(1)+"초"
  delay.setAttribute("aria-valuetext",$("output").textContent)
  $("#summary").textContent=view.width+" × "+view.height+"px · 한 바퀴 "+(sequence.length*time/10).toFixed(1)+"초"
  schedule()
}
delay.oninput=timing
$("#minus").onclick=()=>{delay.stepDown();timing()}
$("#plus").onclick=()=>{delay.stepUp();timing()}
play.onclick=()=>playback(!playing)
document.addEventListener("visibilitychange",schedule)
for(const b of document.querySelectorAll("#mode button"))b.onclick=()=>{
  if(b.value===mode)return
  mode=b.value
  for(const button of $("#mode").children)button.setAttribute("aria-pressed",String(button===b))
  sequence=order(photos.length,mode)
  step=0
  timing()
  paint()
}

function select(index){
  step=sequence.indexOf(index+1)
  playback(false)
}
function thumbnails(){
  strip.replaceChildren()
  photos.forEach(({thumb},i)=>{
    const button=document.createElement("button"),label=document.createElement("b")
    button.setAttribute("aria-label",(i+1)+"번 사진")
    button.setAttribute("aria-pressed","false")
    label.textContent=i+1
    button.append(thumb,label)
    button.onclick=()=>select(i)
    strip.append(button)
  })
}
function move(delta){
  const from=sequence[step]-1,to=from+delta
  if(playing||!photos[to])return
  photos.splice(to,0,photos.splice(from,1)[0])
  thumbnails()
  select(to)
}
earlier.onclick=()=>move(-1)
later.onclick=()=>move(1)
function start(){
  view.width=Math.max(...photos.map(p=>p.width))
  view.height=Math.max(...photos.map(p=>p.height))
  for(const photo of photos){
    const {width,height,pixels}=photo
    if(width===view.width&&height===view.height)continue
    const left=(view.width-width)>>1,top=(view.height-height)>>1
    const padded=new Uint8Array(view.width*view.height)
    for(let y=0;y<height;y++)padded.set(pixels.subarray(y*width,(y+1)*width),(top+y)*view.width+left)
    photo.pixels=padded
  }
  preview=ctx.createImageData(view.width,view.height)
  thumbnails()
  sequence=order(photos.length,mode)
  step=0
  timing()
  show("edit")
  playback(!matchMedia("(prefers-reduced-motion: reduce)").matches)
}

save.onclick=()=>{
  if(save.disabled)return
  save.disabled=true
  playing=false
  clearTimeout(timer)
  status("GIF 만드는 중")
  send({count:photos.length,mode,seconds:delay.valueAsNumber/10})
}
async function encode(plan){
  try{
    const frames=[]
    for(const [i,photo] of photos.entries()){
      status("GIF 만드는 중",(i+1)+" / "+photos.length+"장")
      await new Promise(resolve=>setTimeout(resolve,0))
      if(!strip.isConnected)return
      frames.push(frame(view.width,view.height,photo.pixels,photo.palette))
      photo.pixels=null
    }
    const parts=gifParts(view.width,view.height,frames,plan.order,plan.seconds)
    gif=new File(parts,"Cutz-"+Date.now()+".gif",{type:"image/gif"})
    frames.length=parts.length=0
    clear()
    status("공유 시트에서 ‘이미지 저장’을 선택하세요","움직이는 GIF를 사진 앱에 저장합니다.")
    send("encoded")
  }catch{
    if(!strip.isConnected)return
    stop("GIF를 만들지 못했습니다.")
    send("error")
  }
}

// 시스템이 파일 공유를 지원하지 않으면 GIF 원본에서 사진 저장 메뉴를 열 수 있게 한다.
async function showGIF(){
  try{
    const result=$("#result"),parts=[]
    // 3의 배수로 나누어 중간 조각에 Base64 패딩이 생기지 않게 한다.
    const size=384*1024
    for(let offset=0;offset<gif.size;offset+=size){
      status("GIF 준비 중",Math.floor(offset/gif.size*100)+"%")
      const url=await read(gif.slice(offset,offset+size))
      if(!strip.isConnected)return
      parts.push(url.split(",")[1])
    }
    result.src="data:image/gif;base64,"+parts.join("")
    await result.decode()
    if(!strip.isConnected)return
    status("GIF를 길게 누르세요","메뉴에서 ‘사진 앱에 저장’ 또는 ‘이미지 저장’을 선택하세요.")
    result.hidden=false
  }catch{
    if(!strip.isConnected)return
    stop("GIF를 표시하지 못했습니다.")
  }
  gif=null
}

async function share(manual){
  shareButton.hidden=true
  const item={files:[gif]}
  try{
    if(!navigator.share||!navigator.canShare?.(item))return showGIF()
    await navigator.share(item)
    if(!strip.isConnected)return
    gif=null
    status("공유 시트를 닫았습니다","‘이미지 저장’을 선택했다면 사진 앱에서 GIF를 확인하세요.")
    send("shared")
  }catch(error){
    if(!strip.isConnected)return
    if(error.name==="AbortError"){
      gif=null
      status("저장을 취소했습니다","이 화면을 닫아 주세요.")
      send("cancelled")
    }else if(!manual&&error.name==="NotAllowedError"){
      status("GIF 준비 완료","아래 버튼을 누르고 공유 시트에서 ‘이미지 저장’을 선택하세요.")
      shareButton.hidden=false
    }else await showGIF()
  }
}
shareButton.onclick=()=>{if(!shareButton.hidden)share(true)}

if(nativeCount){
  $("#again").hidden=true
  // 창이 보인 뒤에만 한 번 요청한다. 첫 프레임 알림이 멈추면 타이머가 대신한다.
  let requested=false
  function ready(){
    if(requested||document.hidden||!strip.isConnected)return
    requested=true
    document.removeEventListener("visibilitychange",visible)
    send("ready")
  }
  function visible(){
    if(document.hidden||requested)return
    requestAnimationFrame(()=>requestAnimationFrame(ready))
    setTimeout(ready,200)
  }
  document.addEventListener("visibilitychange",visible)
  visible()
}
return {
  load(data){
    add(data,nativeCount).then(()=>{
      if(photos.length===nativeCount)start()
      else send("next")
    }).catch(()=>{
      if(!strip.isConnected)return
      stop("사진을 읽지 못했습니다.")
      send("error")
    })
    return true
  },
  encode(plan){
    encode(plan)
    return true
  },
  share(){
    if(!gif)return false
    share(false)
    return true
  },
  stop
}
`,body:R(!!e),style:L,shareFiles:!0}}var S="Cutz GIF \uB9CC\uB4E4\uAE30",x={kind:"cancelled"};function W(){return DocumentPicker.open(["public.image"])}function Q(e){let t=Image.fromFile(e);if(!t)throw Error("\uC0AC\uC9C4 \uC77D\uAE30 \uC2E4\uD328");let{width:n,height:i}=t.size,r=Math.min(1,480/Math.max(n,i)),s=Math.max(1,Math.round(n*r)),a=Math.max(1,Math.round(i*r)),l=new DrawContext;return l.opaque=l.respectScreenScale=!1,l.size=new Size(s,a),l.drawImageInRect(t,new Rect(0,0,s,a)),Data.fromPNG(l.getImage()).toBase64String()}var Z={openImagePage:G,show:j,pickFiles:W,readPhoto:Q};async function K(e,t,n,i){for(let a=0;a<i.length;a++){if(await n.next()!==(a?"next":"ready"))return x;try{if(await n.call("load",t.readPhoto(i[a]))!==!0)return x}catch{return await n.call("stop",a+1+"\uBC88\uC9F8 \uC0AC\uC9C4\uC744 \uC77D\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4."),x}}let r=await n.next();if(r==="files"&&!i.length)return"files";if(!q(r)||!A(r,["count","mode","seconds"]))return x;let s=await e.execute(r,{kind:"submit",sequence:1});return s.ok?await n.call("encode",s.data)!==!0||await n.next()!=="encoded"||await n.call("share")!==!0?x:await n.next()==="shared"?{kind:"done"}:x:(await n.call("stop",s.error.message),{kind:"failed",error:s.error})}async function V(e,t=Z){let n=[];for(;;){let i;try{let r=await t.openImagePage(J(n.length));try{i=await K(e,t,r,n)}finally{await r.close()}}catch{return await t.show(S,"\uD3B8\uC9D1 \uD654\uBA74\uC744 \uC5F4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uAE30\uC874 GIF \uB9CC\uB4E4\uAE30 \uB2E8\uCD95\uC5B4\uB97C \uC774\uC6A9\uD558\uC138\uC694. \uC800\uC7A5\uD55C \uD30C\uC77C\uC740 \uC5C6\uC2B5\uB2C8\uB2E4."),x}if(i!=="files")return i;try{if(n=await t.pickFiles(),!n?.length)return x;if(n.length<2||n.length>60)return await t.show(S,`\uC0AC\uC9C4\uC744 2~${60}\uC7A5 \uC120\uD0DD\uD558\uC138\uC694.`),x}catch(r){return/cancel|취소/i.test(String(r))||await t.show(S,"\uC0AC\uC9C4\uC744 \uC5F4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4."),x}}}var _=D({validate(e){let{count:t,mode:n,seconds:i}=e;return!A(e,["count","mode","seconds"])||typeof t!="number"||!Number.isInteger(t)||t<2||t>60||n!=="forward"&&n!=="reverse"&&n!=="pingpong"||typeof i!="number"||!Number.isInteger(i*10)||i<.1||i>2?{ok:!1}:{ok:!0,value:{count:t,mode:n,seconds:i}}},run({count:e,mode:t,seconds:n},i){return{order:P(e,t),seconds:n}},interactive:V});module.exports=_;
})();
