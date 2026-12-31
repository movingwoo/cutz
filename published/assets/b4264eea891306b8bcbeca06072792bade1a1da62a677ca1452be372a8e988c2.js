(() => {
function E(e){return Object.freeze(e)}function D(e){if(!e||typeof e!="object"||Array.isArray(e))return!1;let t=Object.getPrototypeOf(e);return t===null||Object.getPrototypeOf(t)===null&&t.constructor?.name==="Object"}function M(e,t=new Set){if(e===null||typeof e=="string"||typeof e=="boolean")return!0;if(typeof e=="number")return Number.isFinite(e);if(!D(e)&&!Array.isArray(e)||t.has(e)||Object.getOwnPropertySymbols(e).length)return!1;let r=Object.keys(e);if(Array.isArray(e)&&(e.length!==r.length||r.some((i,n)=>i!==String(n)))||Object.getOwnPropertyNames(e).length!==r.length+Number(Array.isArray(e)))return!1;t.add(e);let o=r.every(i=>M(Object.getOwnPropertyDescriptor(e,i)?.value,t));return t.delete(e),o}var R=e=>D(e)&&M(e);function g(e,t){return Object.keys(e).length===t.length&&t.every(r=>Object.prototype.hasOwnProperty.call(e,r))}var x=8192;function N(e){let{rows:t}=e;return!g(e,["rows"])||!Array.isArray(t)||t.length<2||t.length>10||!t.every(r=>Array.isArray(r)&&r.length>0&&r.length<=x&&r.every(Number.isSafeInteger))?{ok:!1}:{ok:!0,value:{rows:t}}}function oe(e){let t=new Uint32Array(e.length),r=0;for(let o=1;o<e.length;o++){for(;r&&e[r]!==e[o];)r=t[r-1];e[r]===e[o]&&r++,t[o]=r}return t}function z(e,t,r,o){let i=(a,l)=>a[o?a.length-1-l:l],n=a=>i(e,a)===i(t,a),s=0;for(;s<r&&n(s);)s++;if(r>=128&&s<r*.06){let a=s;for(let d=s;d<r*.06;d++)n(d)||(a=d+1);let l=a,u=new Set;for(;l<r&&n(l);)u.add(i(e,l++));if(l-a>=12&&u.size>=6)return l}return s}function ae(e,t){let r=Math.min(e.length,t.length),o=z(e,t,r,!1),i=z(e,t,r,!0);if(o+i>=r)return;let n=t.slice(o,t.length-i),s=oe(n),a=0;for(let c=o;c<e.length-i;c++){for(;a&&n[a]!==e[c];)a=s[a-1];n[a]===e[c]&&a++}let l=r<128?2:Math.max(12,Math.ceil(r/100));if(a<l||a===r-o-i)return;let u=r<128?2:6,d=c=>c>=l&&new Set(n.slice(0,c)).size>=u;if(!d(a)||d(s[a-1]))return;for(let c of[e,t]){let I=!1,h=0;for(let $ of c){for(;h&&n[h]!==$;)h=s[h-1];if(n[h]===$&&h++,h===a){if(I)return;I=!0,h=s[h-1]}}}let p=Math.ceil(a/2),f=a/4;for(let c=2;c<a-1;c++)Math.abs(c-a/2)<=f&&n[c-2]===n[c-1]&&n[c-1]===n[c]&&n[c]===n[c+1]&&(p=c,f=Math.abs(c-a/2));return{overlap:a,cut:{bottom:i+a-p,top:o+p}}}function L(e){let t=[],r=[],o=[];for(let i=1;i<e.length;i++){let n=ae(e[i-1],e[i]),s=o[i-2]?.top??0;n&&s+n.cut.bottom<e[i-1].length?(t.push(n.overlap),o.push(n.cut)):(t.push(0),r.push(i),o.push({bottom:0,top:0}))}return{overlaps:t,review:r,cuts:o}}function G(e){if(!Number.isSafeInteger(e)||e<1)throw Error("\uC2E4\uD589 \uC21C\uBC88 \uC624\uB958");return e===1?{kind:"submit",sequence:1}:{kind:"retry",sequence:e}}function v(e){return e instanceof Error&&e.name==="AbortError"||/cancel|취소/i.test(String(e))}function k(e,t){let r=new Alert;return r.title=e,r.message=t,r}function q(e,t,r,o="\uCDE8\uC18C"){let i=k(e,t);for(let n of r)i.addAction(n);return i.addCancelAction(o),i.presentSheet()}async function O(e,t,r,o=!1){let i=k(e,t);return o?i.addDestructiveAction(r):i.addAction(r),i.addCancelAction("\uCDE8\uC18C"),await i.presentAlert()===0}async function T(e,t,r){let o=k(e,t);return o.addAction("\uD655\uC778"),r&&o.addAction(r),await o.presentAlert()===1&&!!r}async function P(){let e=await Photos.fromLibrary();return e?se(e):null}function se(e){return Data.fromPNG(e).toBase64String()}function y(e){return typeof e=="string"&&e.startsWith("iVBORw0KGgo")}function B(e){if(!y(e))throw Error("PNG \uD615\uC2DD \uC624\uB958");let t=Data.fromBase64String(e);if(!t)throw Error("PNG \uBCC0\uD658 \uC2E4\uD328");return t}async function j(e){let t=Image.fromData(B(e));if(!t)throw Error("\uC0AC\uC9C4 \uBCC0\uD658 \uC2E4\uD328");await Photos.save(t)}async function C(e,t){return!!(await DocumentPicker.exportData(B(e),t))?.length}async function A(e){if(typeof Timer>"u")return e();let t,r=new Promise((o,i)=>{t=Timer.schedule(5e3,!1,()=>i(new Error("\uD654\uBA74 \uC900\uBE44 \uC2DC\uAC04 \uCD08\uACFC")))});try{return await Promise.race([e(),r])}finally{t?.invalidate()}}function F(e,t,r){let o="cutz-action://local/"+UUID.string().toLowerCase()+"/",i=!1,n=t.map((s,a)=>o+a);return e.shouldAllowRequest=({url:s})=>{let a=n.indexOf(s);return!i&&a>=0&&(i=!0,r(a)),s==="about:blank"||s.startsWith("data:image/")},n}function w(e){return JSON.stringify(e).replace(/</g,"\\u003c")}function U(e,t=!0){return`<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${t?"img-src data:; ":""}style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>${e.style}</style></head><body>${e.body}
<script>${e.script}</script></body></html>`}async function J(e,t){if(!e.length)throw Error("\uBE48 \uC0AC\uC9C4\uC785\uB2C8\uB2E4.");let r=512*1024;for(let o=0;o<e.length;o+=r){let i=o+r>=e.length,n=await t(e.slice(o,o+r),i);if(n===null)return null;if(i&&typeof n=="string")return n;if(n!==!0)throw Error("\uC0AC\uC9C4 \uC804\uB2EC \uC2E4\uD328")}return!0}async function V(e){let t=new WebView;function r(){let u="",d=new Promise(p=>{u=F(t,["read"],()=>p(!0))[0]});return{url:u,ready:d}}let o=r(),i=U({style:e.style,body:e.body,script:`
document.currentScript.remove()
let url=${w(o.url)}, pending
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
`});await A(async()=>{if(e.shareFiles){let u="https://"+UUID.string().toLowerCase()+".invalid/",d=t.shouldAllowRequest,p=!0;t.shouldAllowRequest=f=>!p||f.url!==u?d(f):(p=!1,!0);try{await t.loadHTML(i,u)}finally{t.shouldAllowRequest=d}}else await t.loadHTML(i);if(await t.evaluateJavaScript('typeof editor==="object" && !!editor',!1)!==!0)throw Error("\uD654\uBA74 \uC900\uBE44 \uC2E4\uD328")});let n,s=!1,a=!1;function l(u){return!n||s?Promise.resolve(null):Promise.race([n,t.evaluateJavaScript(u,!1)])}return{call(u,...d){if(s)return Promise.resolve(null);let p=`editor[${w(u)}](...${w(d)})`;return n?l(p):A(()=>t.evaluateJavaScript(`Promise.resolve().then(()=>${p}).then(completion,()=>completion(null))`,!0))},async next(){if(s)return null;if(a)throw Error("\uC774\uBBF8 \uD654\uBA74 \uC751\uB2F5\uC744 \uAE30\uB2E4\uB9AC\uACE0 \uC788\uC2B5\uB2C8\uB2E4.");a=!0;try{return n??(n=t.present(e.fullscreen??!1).then(()=>(s=!0,null))),!await Promise.race([n,o.ready])||s?null:(o=r(),await l(`take(${w(o.url)})`))}finally{a=!1}},async close(){s=!0,await n}}}var je=String.raw`
function whenVisible(element,ready){
  let frame,timer,done=false
  function clear(){
    if(frame!==undefined)cancelAnimationFrame(frame)
    clearTimeout(timer)
    frame=timer=undefined
  }
  function stop(){
    done=true
    clear()
    document.removeEventListener("visibilitychange",schedule)
    window.removeEventListener("pageshow",schedule)
    window.removeEventListener("pagehide",stop)
  }
  function run(){
    if(done||document.hidden||!element.isConnected)return
    stop()
    ready()
  }
  function schedule(){
    clear()
    if(done||document.hidden)return
    frame=requestAnimationFrame(()=>{frame=requestAnimationFrame(run)})
    timer=setTimeout(run,200)
  }
  document.addEventListener("visibilitychange",schedule)
  window.addEventListener("pageshow",schedule)
  window.addEventListener("pagehide",stop,{once:true})
  schedule()
}
`,H=String.raw`
function receiveImage(accept){
  const chunks=[]
  window.addEventListener("pagehide",()=>{chunks.length=0},{once:true})
  return (part,last=true,...args)=>{
    if(!last){chunks.push(part);return true}
    if(!chunks.length)return accept(part,...args)
    chunks.push(part)
    const data=chunks.join("")
    chunks.length=0
    return accept(data,...args)
  }
}
`,W=String.raw`
function createCanvas(width,height){
  const c=document.createElement("canvas")
  c.width=width
  c.height=height
  return c
}
`,_=String.raw`
function readDataURL(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onerror=reader.onabort=reject
    reader.onload=()=>resolve(reader.result)
    reader.readAsDataURL(file)
  })
}
async function decodeImage(url){
  const image=new Image()
  image.src=url
  await image.decode()
  return image
}
`;var K="#0062CC",S="#75BBFF",Y="#BDD3F2",Q="radial-gradient(ellipse at 46% 0%,#164D96,transparent 72%),linear-gradient(150deg,#0B244A,#061022)";var X=`
<main>
  <section id="start">
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <rect x="12" y="4" width="40" height="56" rx="8" fill="#007aff" stroke="#aedaff"/>
      <path d="M22 16h20M22 23h13M22 41h20M22 48h14" stroke="white" stroke-width="3"/>
      <path d="M5 32h54" stroke="#a8eeff" stroke-dasharray="4 5"/>
    </svg>
    <h1>\uC2A4\uD06C\uB9B0\uC0F7 \uC790\uB3D9 \uBCD1\uD569</h1>
    <p id="message">\uCD5C\uB300 10\uC7A5\uAE4C\uC9C0 \uBCD1\uD569 \uAC00\uB2A5</p>
    <p id="problem" role="alert" hidden></p>
    <input id="picker" type="file" multiple accept="image/*" hidden>
    <button id="choose" class="primary">\uC0AC\uC9C4 \uC120\uD0DD</button>
    <button id="single">\uD55C \uC7A5\uC529 \uC120\uD0DD</button>
  </section>
  <section id="order" hidden>
    <header>
      <div class="bar"><h1>\uC2A4\uD06C\uB9B0\uC0F7 \uC21C\uC11C</h1><b id="count"></b><button id="again">\uB2E4\uC2DC \uC120\uD0DD</button></div>
      <p>\uC704\uC5D0\uC11C \uC544\uB798 \uC21C\uC11C\uB85C \uC815\uB82C</p>
    </header>
    <ol id="files"></ol>
    <footer><button id="merge" class="primary">\uBCD1\uD569 \uBBF8\uB9AC\uBCF4\uAE30</button></footer>
  </section>
  <section id="preview" hidden>
    <header>
      <div class="bar">
        <button id="back">\uC21C\uC11C \uBCC0\uACBD</button>
        <h1>\uBCD1\uD569 \uBBF8\uB9AC\uBCF4\uAE30</h1>
        <span id="size"></span>
      </div>
      <nav aria-label="\uACBD\uACC4 \uC120\uD0DD"></nav>
    </header>
    <div id="scroll"><div id="sheet" role="img" aria-label="\uBCD1\uD569 \uACB0\uACFC"></div></div>
    <footer>
      <div id="controls" hidden>
        <div id="trims"></div>
        <div class="actions">
          <button id="keep">\uC870\uC815 \uCDE8\uC18C</button><button id="apply" class="primary">\uC870\uC815 \uC644\uB8CC</button>
        </div>
      </div>
      <button id="review" class="primary" hidden></button>
      <div id="outputs" hidden>
        <p id="photoError" role="alert" hidden>\uC0AC\uC9C4\uC5D0 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. Scriptable\uC758 \uC0AC\uC9C4 \uCD94\uAC00 \uAD8C\uD55C\uC744 \uD655\uC778\uD558\uAC70\uB098 PNG\uB85C \uB0B4\uBCF4\uB0B4\uC138\uC694.</p>
        <div class="actions">
          <button id="photo" class="primary">\uC0AC\uC9C4\uC5D0 \uC800\uC7A5</button><button id="save">PNG \uB0B4\uBCF4\uB0B4\uAE30</button>
        </div>
      </div>
    </footer>
  </section>
  <section id="progress" role="status" hidden><h1></h1><p></p></section>
</main>
<template id="entry">
  <li>
    <img alt="">
    <div><b></b><strong></strong><small></small></div>
    <button><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15L12 8L19 15"/></svg></button>
    <button><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9L12 16L19 9"/></svg></button>
  </li>
</template>
<template id="trim">
  <div class="trim">
    <label></label><button>\u2212</button><input type="range" min="0" step="1"><button>+</button><output></output>
  </div>
</template>`,Z=`
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;font:16px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;
  letter-spacing:-.02em;color:#f7faff;background:${Q};color-scheme:dark}
main{max-width:840px;margin:auto;height:100vh;height:100dvh;--pad:clamp(12px,4.4vw,26px);
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
section{display:flex;flex-direction:column;height:100%}
header,footer{padding:var(--pad)}
.bar,.actions,li,.trim,nav{display:flex;align-items:center;gap:8px}
.bar{justify-content:space-between}
h1,p,ol{margin:0;padding:0}
h1{font-size:clamp(23px,5vw,29px);letter-spacing:-.04em}
p,small,#size{font-size:14px;line-height:1.45;color:${Y}}
p{margin-top:6px;word-break:keep-all}
button{appearance:none;cursor:pointer;touch-action:manipulation;font:inherit;font-weight:650;color:#e0eeff;
  min-width:44px;min-height:44px;border:0;padding:0 10px;border-radius:13px;background:#a0c4ff25}
button:disabled{opacity:.32;cursor:default}
button:active:enabled{filter:brightness(.83)}
button:focus-visible{outline:3px solid white;outline-offset:2px}
.primary{width:100%;min-height:50px;color:white;background:${K};font-size:17px}
#start{max-width:460px;margin:auto;padding:var(--pad);text-align:center;overflow:auto}
#start svg{flex:none;width:68px;margin:auto auto 20px}
#start p{font-size:16px;white-space:pre-line;overflow-wrap:anywhere;margin:12px 0}
#problem,#photoError{color:#ffda96}
#start button{width:100%;flex:none;margin-top:12px}
#start #single{margin-bottom:auto}
#again{margin-left:auto;font-size:14px}
#count,li b{color:#cae3ff;background:#5da8ff2b;padding:5px 10px;border-radius:20px;font-size:14px}
#files,#scroll{overflow:auto;min-height:0;flex:1;overscroll-behavior:contain}
#files{padding:0 var(--pad);list-style:none}
li{background:#ffffff0e;border:1px solid #bbd7ff26;border-radius:17px;padding:12px;margin-bottom:10px}
li img{width:clamp(48px,16vw,76px);height:94px;object-fit:contain;background:#061126;border-radius:8px}
li div{flex:1;min-width:0;padding-left:4px}
li b{background:none;padding:0;color:${S}}
strong{display:block;margin:2px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
svg{display:block;width:23px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
#preview header{padding-block:4px 10px}
#preview h1{font-size:clamp(16px,4vw,20px)}
#back{background:none;font-size:14px;padding:0;color:#d0e6ff}
#size{font-size:12px;font-variant-numeric:tabular-nums}
nav{overflow:auto;padding:2px;scrollbar-width:none}
nav button{flex:none;font-size:14px;background:#9ec6ff1a}
nav button[aria-pressed=true]{background:#e6f1ff;color:#103169}
nav button[data-review=true]{color:#ffda96}
nav button[data-review=true][aria-pressed=true]{background:#ffdfa5;color:#593a13}
#scroll{background:#040e20;padding:12px}
#sheet{max-width:610px;margin:auto;position:relative}
.strip{overflow:hidden;background:white}
.strip img{width:100%;display:block}
.seam{position:relative}
.seam::after{content:"";position:absolute;inset:0 0 auto;border-top:2px dashed #007aff;box-shadow:0 1px #ffffffb0}
.trim{font-size:14px;gap:4px}
.trim button{font-size:21px;color:#cfe6ff;background:transparent}
.trim input{flex:1;min-width:0;accent-color:${S};margin:0;height:44px}
output{font-variant-numeric:tabular-nums;text-align:right;width:53px;font-size:13px}
.actions{margin-top:6px}
.actions>*{flex:1;min-height:48px}
#outputs button{font-size:clamp(15px,4vw,17px);white-space:nowrap}
#progress{justify-content:center;text-align:center;padding:22px}
@media(max-height:600px){
  header,footer{padding-block:6px}
  #controls{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px}
  #controls .actions{flex-direction:column;margin:0;gap:0}
  #controls .actions button{min-height:44px;font-size:14px}
}
@media(max-width:480px){
  #controls{display:block}
  #size{max-width:82px}
}
`;var ee=String.raw`
${W}
${_}

async function inspect(name,base64){
  const type=base64.startsWith("iVBORw0KGgo")?"png":base64.startsWith("/9j/")?"jpeg":null
  if(!type)return {error:"PNG 또는 JPEG 스크린샷을 선택하세요."}
  const url="data:image/"+type+";base64,"+base64
  let image
  try{image=await decodeImage(url)}catch{return {error:"이미지를 열 수 없습니다."}}
  const width=image.naturalWidth,height=image.naturalHeight
  if(!width||!height||width>8192||height>${x}||width*height>16000000)
    return {error:"가로와 세로가 각각 8,192px 이내인 1,600만 화소 이하의 이미지를 선택하세요."}

  // 스크롤 표시가 나타나는 양 끝은 비교에서만 뺀다. 세로 해상도는 한 행씩 유지한다.
  const w=Math.min(width,128), margin=Math.floor(width*.02)
  const c=createCanvas(w,height), ctx=c.getContext("2d")
  ctx.drawImage(image,margin,0,width-margin*2,height,0,0,w,height)
  const bytes=ctx.getImageData(0,0,w,height).data
  const rows=[]
  for(let y=0,p=0;y<height;y++){
    let hash=2166136261
    for(let i=0;i<w*4;i++)hash=Math.imul(hash^(bytes[p++]>>3),16777619)
    rows.push(hash>>>0)
  }
  c.width=Math.min(720,width)
  c.height=Math.max(1,Math.round(height*c.width/width))
  ctx.drawImage(image,0,0,c.width,c.height)
  const source=c.toDataURL("image/png")
  c.width=c.height=0
  image.removeAttribute("src")
  if(source==="data:,")throw Error()
  // 미리보기에서 Scriptable 콜백을 기다리지 않도록 사진을 읽을 때 축소판도 준비한다.
  const thumb=await decodeImage(source)
  thumb.alt=""
  return {name,url,width,height,rows,thumb}
}
`;var te=String.raw`
async function encode(parts,width,height,progress){
  if(typeof CompressionStream==="undefined"){
    if(width*height>16000000||height>8192)throw Error()
    const c=createCanvas(width,height),ctx=c.getContext("2d")
    let y=0
    try{
      for(const [i,part] of parts.entries()){
        progress(i)
        const image=await decodeImage(part.image.url)
        ctx.drawImage(image,0,part.top,width,part.height,0,y,width,part.height)
        y+=part.height
        image.removeAttribute("src")
      }
      return c.toDataURL("image/png").split(",")[1]
    }finally{
      c.width=c.height=0
    }
  }
  const crcTable=Uint32Array.from({length:256},(_,n)=>{
    for(let k=0;k<8;k++)n=(n>>>1)^((n&1)?0xedb88320:0)
    return n
  })
  const bytes=[new Uint8Array([137,80,78,71,13,10,26,10])]
  function uint32(n){
    return new Uint8Array([n>>>24,n>>>16,n>>>8,n])
  }
  function chunk(name,data){
    const type=Uint8Array.from(name,c=>c.charCodeAt(0))
    let crc=-1
    for(const block of [type,data]){
      for(let i=0;i<block.length;i++)crc=crcTable[(crc^block[i])&255]^(crc>>>8)
    }
    bytes.push(uint32(data.length),type,data,uint32(~crc))
  }
  chunk("IHDR",new Uint8Array([...uint32(width),...uint32(height),8,6,0,0,0]))
  const stream=new CompressionStream("deflate")
  const writer=stream.writable.getWriter(), reader=stream.readable.getReader()
  async function collect(){
    for(;;){
      const {value,done}=await reader.read()
      if(done)return
      chunk("IDAT",value)
    }
  }
  async function draw(){
    const c=createCanvas(width,128),ctx=c.getContext("2d",{willReadFrequently:true})
    const stride=width*4
    try{
      for(const [i,part] of parts.entries()){
        progress(i)
        const image=await decodeImage(part.image.url)
        for(let y=0;y<part.height;y+=128){
          const count=Math.min(128,part.height-y)
          ctx.clearRect(0,0,width,count)
          ctx.drawImage(image,0,part.top+y,width,count,0,0,width,count)
          const rgba=ctx.getImageData(0,0,width,count).data
          const rows=new Uint8Array((stride+1)*count)
          // 각 행의 첫 바이트 0은 PNG의 필터 없음이다.
          for(let j=0;j<count;j++)rows.set(rgba.subarray(j*stride,(j+1)*stride),1+j*(stride+1))
          await writer.write(rows)
        }
        image.removeAttribute("src")
      }
      await writer.close()
    }catch(error){
      await writer.abort(error)
      throw error
    }finally{
      c.width=c.height=0
    }
  }
  await Promise.all([draw(),collect()])
  chunk("IEND",new Uint8Array())
  return (await readDataURL(new Blob(bytes,{type:"image/png"}))).split(",")[1]
}
`;var ce=String.raw`
${H}
${ee}
${te}

const $=s=>document.querySelector(s)
const images=[], files=$("#files"), nav=$("nav"), sheet=$("#sheet"), scroll=$("#scroll")
const save=$("#save"), photo=$("#photo"), review=$("#review"), merge=$("#merge")
let joins=[],current=-1,changed=true
function show(id){
  document.querySelectorAll("section").forEach(section=>section.hidden=section.id!==id)
}
function status(title,description=""){
  $("#progress h1").textContent=title
  $("#progress p").textContent=description
  show("progress")
}
const picker=$("#picker")
async function add(name,data){
  const label=(images.length+1)+"번 "+name
  const image=await inspect(name,typeof data==="string"?data:(await readDataURL(data)).split(",")[1])
  if(!picker.isConnected)return false
  if(image.error)return label+" · "+image.error
  const first=images[0]
  if(first&&(first.width!==image.width||Math.sign(first.height-first.width)!==Math.sign(image.height-image.width)))
    return label+" ("+image.width+"×"+image.height+"px)와 1번 사진 ("+first.width+"×"+first.height+"px)의 너비 또는 방향이 다릅니다."
  images.push(image)
  changed=true
  return true
}
function startOver(problem){
  images.length=0
  files.replaceChildren()
  sheet.replaceChildren()
  $("#problem").textContent=problem
  $("#problem").hidden=false
  $("#choose").textContent="다시 선택"
  show("start")
}
async function selectPhotos(photos){
  if(!photos.length||picker.disabled)return
  if(photos.length<2||photos.length>10)return startOver("사진을 2~10장 선택하세요.")
  picker.disabled=true
  images.length=0
  files.replaceChildren()
  sheet.replaceChildren()
  try{
    for(const [index,photo] of photos.entries()){
      if(!picker.isConnected)return
      status("사진 불러오는 중",(index+1)+" / "+photos.length+"장")
      const result=await add(photo.name||"스크린샷 "+(index+1),photo)
      if(result!==true)return startOver(result)
    }
    order()
    show("order")
  }catch{
    if(picker.isConnected)startOver("사진을 불러오지 못했습니다. PNG 또는 JPEG를 선택하세요.")
  }finally{
    picker.disabled=false
  }
}
$("#choose").onclick=$("#again").onclick=()=>picker.click()
picker.onchange=()=>{
  const photos=Array.from(picker.files)
  picker.value=""
  selectPhotos(photos)
}
$("#single").onclick=async()=>{
  status("사진 보관함 준비 중")
  if(await send("pick-photos")===false||!picker.isConnected)return
  status("이 화면을 닫아 주세요","사진 보관함에서 스크린샷을 한 장씩 선택합니다.")
}
function order(){
  files.replaceChildren()
  $("#count").textContent=images.length+"장"
  images.forEach((image,i)=>{
    const item=$("#entry").content.firstElementChild.cloneNode(true)
    item.querySelector("img").src=image.thumb.src
    item.querySelector("b").textContent=(i+1)+"번"
    item.querySelector("strong").textContent=image.name
    item.querySelector("small").textContent=image.width+" × "+image.height+"px"
    item.querySelectorAll("button").forEach((button,k)=>{
      const to=i+(k?1:-1)
      button.disabled=!images[to]
      button.setAttribute("aria-label",(i+1)+"번 "+(k?"아래로":"위로"))
      button.onclick=()=>{
        images.splice(to,0,images.splice(i,1)[0])
        changed=true
        order()
        files.children[to].scrollIntoView({block:"nearest"})
      }
    })
    files.append(item)
  })
}
merge.onclick=()=>{
  if(merge.disabled)return
  if(!changed){
    show("preview")
    select(current)
    return
  }
  merge.disabled=true
  status("겹친 부분을 찾고 있습니다")
  send({rows:images.map(image=>image.rows)})
}
$("#back").onclick=()=>{
  merge.disabled=false
  show("order")
}
function parts(){
  return images.map((image,i)=>{
    const top=joins[i-1]?.top||0,bottom=joins[i]?.bottom||0
    return {image,top,height:image.height-top-bottom}
  })
}
const total=list=>list.reduce((sum,part)=>sum+part.height,0)
const nextReview=()=>joins.findIndex(join=>join.review)
function tabs(){
  nav.replaceChildren()
  for(let i=-1;i<joins.length;i++){
    const b=document.createElement("button")
    const join=joins[i]
    b.textContent=i<0?"미리보기":(i+1)+"·"+(i+2)+" "+(join.review?"세부 조정":join.mode)
    b.dataset.review=String(!!join?.review)
    b.setAttribute("aria-pressed",String(i===current))
    b.onclick=()=>select(i)
    nav.append(b)
  }
  nav.children[current+1].scrollIntoView({block:"nearest",inline:"nearest"})
  const count=joins.filter(join=>join.review).length
  review.textContent="경계 "+count+"곳 확인하기"
  review.hidden=current>=0||count===0
  $("#outputs").hidden=current>=0||count>0
}
function render(){
  const list=parts()
  $("#size").textContent=images[0].width+"×"+total(list)+"px"
  list.forEach(({image,top,height},i)=>{
    const strip=sheet.children[i]
    strip.style.aspectRatio=image.width+" / "+height
    strip.firstChild.style.transform="translateY("+(-100*top/image.height)+"%)"
    strip.classList.toggle("seam",current>=0&&i===current+1)
  })
  if(current>=0)scroll.scrollTop=sheet.children[current+1].offsetTop-scroll.clientHeight/2+12
  else scroll.scrollTop=0
}
function trim(key,label,max){
  const row=$("#trim").content.firstElementChild.cloneNode(true)
  const input=row.querySelector("input"),value=row.querySelector("output")
  const [minus,plus]=row.querySelectorAll("button"),join=joins[current]
  input.id=key
  input.max=max
  row.querySelector("label").htmlFor=key
  row.querySelector("label").textContent=label
  minus.setAttribute("aria-label",label+" 1픽셀 덜 자르기")
  plus.setAttribute("aria-label",label+" 1픽셀 더 자르기")
  function sync(){
    input.value=join[key]
    value.textContent=join[key]+"px"
    minus.disabled=join[key]===0
    plus.disabled=join[key]===max
  }
  function adjust(n){
    join[key]=Math.max(0,Math.min(max,n))
    join.review=true
    $("#apply").disabled=!join.top&&!join.bottom
    sync()
    tabs()
    render()
  }
  input.oninput=()=>adjust(Number(input.value))
  minus.onclick=()=>adjust(join[key]-1)
  plus.onclick=()=>adjust(join[key]+1)
  sync()
  $("#trims").append(row)
}
function select(index){
  current=index
  $("#controls").hidden=index<0
  $("#trims").replaceChildren()
  if(index>=0){
    const join=joins[index]
    $("#apply").disabled=!join.review||(!join.top&&!join.bottom)
    trim("bottom","앞 장 아래",images[index].height-1-(joins[index-1]?.top||0))
    trim("top","뒤 장 위",images[index+1].height-1-(joins[index+1]?.bottom||0))
  }
  tabs()
  render()
}
function approve(keep){
  const join=joins[current]
  if(keep)join.bottom=join.top=0
  join.mode=join.bottom||join.top?"조정":"원본"
  join.review=false
  select(nextReview())
}
$("#apply").onclick=()=>approve(false)
$("#keep").onclick=()=>approve(true)

review.onclick=()=>select(nextReview())
photo.onclick=()=>output(true)
save.onclick=()=>output(false)
async function output(toPhotos){
  if(save.disabled||current>=0||nextReview()>=0)return
  save.disabled=photo.disabled=true
  $("#photoError").hidden=true
  const list=parts()
  try{
    const data=await encode(list,images[0].width,total(list),i=>{
      if(!sheet.isConnected)throw Error()
      status("PNG 만드는 중",(i+1)+" / "+list.length+"장")
    })
    if(!sheet.isConnected)return
    if(!data.startsWith("iVBORw0KGgo"))throw Error()
    if(toPhotos){
      status("사진에 저장 중")
      await send({photo:data})
      return
    }
    if(await send(data)===false||!sheet.isConnected)return
    status("PNG 준비 완료","이 화면을 닫고 파일 앱에서 저장 위치를 선택하세요.")
  }catch{
    if(!sheet.isConnected)return
    status("PNG를 만들지 못했습니다","저장한 이미지가 없습니다. 화면을 닫아 주세요.")
    send("encode-error")
  }
}
window.addEventListener("pagehide",()=>{
  for(const image of images)image.thumb.removeAttribute("src")
  images.length=0
  joins=[]
},{once:true})
const collect=receiveImage((data,name)=>add(name,data))
return {
  add(name,part,last){return collect(part,last,name)},
  order(){
    $("#again").hidden=true
    order()
    show("order")
    return true
  },
  preview(plan){
    joins=plan.cuts.map((cut,i)=>({...cut,review:plan.review.includes(i+1),mode:"자동"}))
    sheet.replaceChildren()
    for(const image of images){
      const strip=document.createElement("div")
      strip.className="strip"
      strip.append(image.thumb)
      sheet.append(strip)
    }
    changed=false
    show("preview")
    select(nextReview())
    return true
  },
  photoResult(requested){
    if(requested){
      status("사진 앱에 저장을 요청했습니다","사진 앱에서 결과를 확인하세요.")
    }else{
      save.disabled=photo.disabled=false
      $("#photoError").hidden=false
      show("preview")
      select(-1)
    }
    return true
  },
  stop(message){
    status(message,"저장한 이미지가 없습니다. 화면을 닫아 주세요.")
    return true
  }
}
`,re={body:X,style:Z,script:ce};var b="Cutz \uC2A4\uD06C\uB9B0\uC0F7 \uC790\uB3D9 \uBCD1\uD569",m={kind:"cancelled"},le={pickPhoto:P,openImagePage:V,savePhoto:j,exportPNG:C,choose:q,confirm:O,show:T};async function ue(e,t){let r=0;for(;r<10;){let o;try{o=await t.pickPhoto()}catch(n){return v(n)||await t.show(b,"\uC0AC\uC9C4\uC744 \uAC00\uC838\uC624\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. Scriptable\uC758 \uC0AC\uC9C4 \uC811\uADFC \uAD8C\uD55C\uC744 \uD655\uC778\uD558\uC138\uC694."),!1}if(!o)return!1;let i=await J(o,(n,s)=>e.call("add","\uC2A4\uD06C\uB9B0\uC0F7 "+(r+1),n,s));if(typeof i=="string"){if(!await t.confirm(b,i,"\uB2E4\uC2DC \uC120\uD0DD"))return!1;continue}if(i!==!0)throw Error("\uC0AC\uC9C4 \uC77D\uAE30 \uC2E4\uD328");if(r++,r>=2&&r<10){let n=await t.choose(b,r+"\uC7A5 \uC120\uD0DD\uB428",["\uC120\uD0DD \uC644\uB8CC","\uC0AC\uC9C4 \uCD94\uAC00"]);if(n===0)break;if(n!==1)return!1}}if(await e.call("order")!==!0)throw Error("\uC0AC\uC9C4 \uBAA9\uB85D \uD45C\uC2DC \uC2E4\uD328");return!0}async function de(e,t,r,o){let i=0;for(;;){let n=await t.next();if(n===null||n==="encode-error")return m;if(n==="pick-photos"&&!r&&!i||i&&y(n))return n;if(!R(n))throw Error("\uD654\uBA74 \uC751\uB2F5 \uC624\uB958");if(i&&g(n,["photo"])&&y(n.photo)){try{await o.savePhoto(n.photo)}catch{if(await t.call("photoResult",!1)!==!0)return m;continue}return await t.call("photoResult",!0).catch(()=>{}),{kind:"done"}}if(!g(n,["rows"]))throw Error("\uD654\uBA74 \uC751\uB2F5 \uC624\uB958");i++;let s=await e.execute(n,G(i));if(!s.ok)return await t.call("stop",s.error.message),{kind:"failed",error:s.error};let a=await t.call("preview",s.data);if(a===null)return m;if(a!==!0)throw Error("\uBBF8\uB9AC\uBCF4\uAE30 \uC2E4\uD328")}}async function ne(e,t=le){let r=!1;for(;;){let o;try{let i=await t.openImagePage(re);try{if(r&&!await ue(i,t))return m;o=await de(e,i,r,t)}finally{await i.close()}}catch{return await t.show(b,"\uBBF8\uB9AC\uBCF4\uAE30\uB97C \uC5F4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uC774\uBBF8\uC9C0\uB97C \uC800\uC7A5\uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4."),m}if(o==="pick-photos"){r=!0;continue}if(typeof o!="string")return o;try{return await t.exportPNG(o,"Cutz-"+Date.now()+".png")?{kind:"done"}:m}catch(i){return v(i)||await t.show(b,"PNG \uD30C\uC77C\uC744 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4."),m}}}var ie=E({validate:N,run(e,t){return L(e.rows)},interactive:ne});module.exports=ie;
})();
