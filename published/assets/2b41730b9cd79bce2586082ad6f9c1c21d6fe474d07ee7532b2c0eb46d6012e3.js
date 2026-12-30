(() => {
function A(t){return Object.freeze(t)}function C(t){if(!t||typeof t!="object"||Array.isArray(t))return!1;let e=Object.getPrototypeOf(t);return e===null||Object.getPrototypeOf(e)===null&&e.constructor?.name==="Object"}function $(t,e=new Set){if(t===null||typeof t=="string"||typeof t=="boolean")return!0;if(typeof t=="number")return Number.isFinite(t);if(!C(t)&&!Array.isArray(t)||e.has(t)||Object.getOwnPropertySymbols(t).length)return!1;let r=Object.keys(t);if(Array.isArray(t)&&(t.length!==r.length||r.some((i,n)=>i!==String(n)))||Object.getOwnPropertyNames(t).length!==r.length+Number(Array.isArray(t)))return!1;e.add(t);let o=r.every(i=>$(Object.getOwnPropertyDescriptor(t,i)?.value,e));return e.delete(t),o}var S=t=>C(t)&&$(t);function f(t,e){return Object.keys(t).length===e.length&&e.every(r=>Object.prototype.hasOwnProperty.call(t,r))}var b=8192;function E(t){let{rows:e}=t;return!f(t,["rows"])||!Array.isArray(e)||e.length<2||e.length>10||!e.every(r=>Array.isArray(r)&&r.length>0&&r.length<=b&&r.every(Number.isSafeInteger))?{ok:!1}:{ok:!0,value:{rows:e}}}function Q(t){let e=new Uint32Array(t.length),r=0;for(let o=1;o<t.length;o++){for(;r&&t[r]!==t[o];)r=e[r-1];t[r]===t[o]&&r++,e[o]=r}return e}function D(t,e,r,o){let i=(a,l)=>a[o?a.length-1-l:l],n=a=>i(t,a)===i(e,a),s=0;for(;s<r&&n(s);)s++;if(r>=128&&s<r*.06){let a=s;for(let d=s;d<r*.06;d++)n(d)||(a=d+1);let l=a,p=new Set;for(;l<r&&n(l);)p.add(i(t,l++));if(l-a>=12&&p.size>=6)return l}return s}function X(t,e){let r=Math.min(t.length,e.length),o=D(t,e,r,!1),i=D(t,e,r,!0);if(o+i>=r)return;let n=e.slice(o,e.length-i),s=Q(n),a=0;for(let c=o;c<t.length-i;c++){for(;a&&n[a]!==t[c];)a=s[a-1];n[a]===t[c]&&a++}let l=r<128?2:Math.max(12,Math.ceil(r/100));if(a<l||a===r-o-i)return;let p=r<128?2:6,d=c=>c>=l&&new Set(n.slice(0,c)).size>=p;if(!d(a)||d(s[a-1]))return;for(let c of[t,e]){let j=!1,u=0;for(let P of c){for(;u&&n[u]!==P;)u=s[u-1];if(n[u]===P&&u++,u===a){if(j)return;j=!0,u=s[u-1]}}}let w=Math.ceil(a/2),k=a/4;for(let c=2;c<a-1;c++)Math.abs(c-a/2)<=k&&n[c-2]===n[c-1]&&n[c-1]===n[c]&&n[c]===n[c+1]&&(w=c,k=Math.abs(c-a/2));return{overlap:a,cut:{bottom:i+a-w,top:o+w}}}function I(t){let e=[],r=[],o=[];for(let i=1;i<t.length;i++){let n=X(t[i-1],t[i]),s=o[i-2]?.top??0;n&&s+n.cut.bottom<t[i-1].length?(e.push(n.overlap),o.push(n.cut)):(e.push(0),r.push(i),o.push({bottom:0,top:0}))}return{overlaps:e,review:r,cuts:o}}function y(t,e){let r=new Alert;return r.title=t,r.message=e,r}function M(t,e,r,o="\uCDE8\uC18C"){let i=y(t,e);for(let n of r)i.addAction(n);return i.addCancelAction(o),i.presentSheet()}async function R(t,e,r,o=!1){let i=y(t,e);return o?i.addDestructiveAction(r):i.addAction(r),i.addCancelAction("\uCDE8\uC18C"),await i.presentAlert()===0}async function z(t,e,r){let o=y(t,e);return o.addAction("\uD655\uC778"),r&&o.addAction(r),await o.presentAlert()===1&&!!r}async function x(t){if(typeof Timer>"u")return t();let e,r=new Promise((o,i)=>{e=Timer.schedule(5e3,!1,()=>i(new Error("\uD654\uBA74 \uC900\uBE44 \uC2DC\uAC04 \uCD08\uACFC")))});try{return await Promise.race([t(),r])}finally{e?.invalidate()}}function N(t,e,r){let o="cutz-action://local/"+UUID.string().toLowerCase()+"/",i=!1,n=e.map((s,a)=>o+a);return t.shouldAllowRequest=({url:s})=>{let a=n.indexOf(s);return!i&&a>=0&&(i=!0,r(a)),s==="about:blank"||s.startsWith("data:image/")},n}function m(t){return JSON.stringify(t).replace(/</g,"\\u003c")}async function O(){let t=await Photos.fromLibrary();return t?Data.fromPNG(t).toBase64String():null}function B(t){if(!t.startsWith("iVBORw0KGgo"))throw Error("PNG \uD615\uC2DD \uC624\uB958");let e=Data.fromBase64String(t);if(!e)throw Error("PNG \uBCC0\uD658 \uC2E4\uD328");return e}async function G(t){let e=Image.fromData(B(t));if(!e)throw Error("\uC0AC\uC9C4 \uBCC0\uD658 \uC2E4\uD328");await Photos.save(e)}async function q(t,e){return!!(await DocumentPicker.exportData(B(t),e))?.length}async function T(t){let e=new WebView;function r(){let l="",p=new Promise(d=>{l=N(e,["read"],()=>d(!0))[0]});return{url:l,ready:p}}let o=r(),i=`<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>${t.style}</style></head><body>${t.body}
<script>
document.currentScript.remove()
let url=${m(o.url)}, pending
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
${t.script}
})()
</script></body></html>`;await x(async()=>{if(await e.loadHTML(i),await e.evaluateJavaScript('typeof editor==="object" && !!editor',!1)!==!0)throw Error("\uD654\uBA74 \uC900\uBE44 \uC2E4\uD328")});let n,s=!1;function a(l){return!n||s?Promise.resolve(null):Promise.race([n,e.evaluateJavaScript(l,!1)])}return{call(l,...p){let d=`editor[${m(l)}](...${m(p)})`;return n?a(d):x(()=>e.evaluateJavaScript(`Promise.resolve().then(()=>${d}).then(completion,()=>completion(null))`,!0))},async next(){return n??(n=e.present(!1).then(()=>(s=!0,null))),!await Promise.race([n,o.ready])||s?null:(o=r(),a(`take(${m(o.url)})`))},async close(){await n}}}var L="#0062CC",v="#75BBFF",U="#BDD3F2",F="radial-gradient(ellipse at 46% 0%,#164D96,transparent 72%),linear-gradient(150deg,#0B244A,#061022)";var V=`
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
</template>`,J=`
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;font:16px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;
  letter-spacing:-.02em;color:#f7faff;background:${F};color-scheme:dark}
main{max-width:840px;margin:auto;height:100vh;height:100dvh;--pad:clamp(12px,4.4vw,26px);
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
section{display:flex;flex-direction:column;height:100%}
header,footer{padding:var(--pad)}
.bar,.actions,li,.trim,nav{display:flex;align-items:center;gap:8px}
.bar{justify-content:space-between}
h1,p,ol{margin:0;padding:0}
h1{font-size:clamp(23px,5vw,29px);letter-spacing:-.04em}
p,small,#size{font-size:14px;line-height:1.45;color:${U}}
p{margin-top:6px;word-break:keep-all}
button{appearance:none;cursor:pointer;touch-action:manipulation;font:inherit;font-weight:650;color:#e0eeff;
  min-width:44px;min-height:44px;border:0;padding:0 10px;border-radius:13px;background:#a0c4ff25}
button:disabled{opacity:.32;cursor:default}
button:active:enabled{filter:brightness(.83)}
button:focus-visible{outline:3px solid white;outline-offset:2px}
.primary{width:100%;min-height:50px;color:white;background:${L};font-size:17px}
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
li b{background:none;padding:0;color:${v}}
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
.trim input{flex:1;min-width:0;accent-color:${v};margin:0;height:44px}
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
`;var W=String.raw`
function canvas(width,height){
  const c=document.createElement("canvas")
  c.width=width
  c.height=height
  return c
}

async function decode(url){
  const image=new Image()
  image.src=url
  await image.decode()
  return image
}

async function inspect(name,base64){
  const type=base64.startsWith("iVBORw0KGgo")?"png":base64.startsWith("/9j/")?"jpeg":null
  if(!type)return {error:"PNG 또는 JPEG 스크린샷을 선택하세요."}
  const url="data:image/"+type+";base64,"+base64
  let image
  try{image=await decode(url)}catch{return {error:"이미지를 열 수 없습니다."}}
  const width=image.naturalWidth,height=image.naturalHeight
  if(!width||!height||width>8192||height>${b}||width*height>16000000)
    return {error:"가로와 세로가 각각 8,192px 이내인 1,600만 화소 이하의 이미지를 선택하세요."}

  // 스크롤 표시가 나타나는 양 끝은 비교에서만 뺀다. 세로 해상도는 한 행씩 유지한다.
  const w=Math.min(width,128), margin=Math.floor(width*.02)
  const c=canvas(w,height), ctx=c.getContext("2d")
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
  const thumb=await decode(source)
  thumb.alt=""
  return {name,url,width,height,rows,thumb}
}
`;var H=String.raw`
function fileBase64(parts){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onerror=reject
    reader.onload=()=>resolve(reader.result.split(",")[1])
    reader.readAsDataURL(new Blob(parts,{type:"image/png"}))
  })
}

async function encode(parts,width,height,progress){
  if(typeof CompressionStream==="undefined"){
    if(width*height>16000000||height>8192)throw Error()
    const c=canvas(width,height),ctx=c.getContext("2d")
    let y=0
    try{
      for(const [i,part] of parts.entries()){
        progress(i)
        const image=await decode(part.image.url)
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
    const c=canvas(width,128),ctx=c.getContext("2d",{willReadFrequently:true})
    const stride=width*4
    try{
      for(const [i,part] of parts.entries()){
        progress(i)
        const image=await decode(part.image.url)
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
  return fileBase64(bytes)
}
`;var Z=String.raw`
${W}
${H}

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
function readPhoto(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result.split(",")[1])
    reader.onerror=reader.onabort=reject
    reader.readAsDataURL(file)
  })
}
async function add(name,data){
  const label=(images.length+1)+"번 "+name
  const image=await inspect(name,typeof data==="string"?data:await readPhoto(data))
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
  await send("pick-photos")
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
    if(!data.startsWith("iVBORw0KGgo"))throw Error()
    if(toPhotos){
      status("사진에 저장 중")
      await send({photo:data})
      return
    }
    await send(data)
    status("PNG 준비 완료","이 화면을 닫고 파일 앱에서 저장 위치를 선택하세요.")
  }catch{
    status("PNG를 만들지 못했습니다","저장한 이미지가 없습니다. 화면을 닫아 주세요.")
    send("encode-error")
  }
}
return {
  add,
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
`,K={body:V,style:J,script:Z};var g="Cutz \uC2A4\uD06C\uB9B0\uC0F7 \uC790\uB3D9 \uBCD1\uD569",h={kind:"cancelled"},tt={pickPhoto:O,openImagePage:T,savePhoto:G,exportPNG:q,choose:M,confirm:R,show:z};async function et(t,e){let r=0;for(;r<10;){let o;try{o=await e.pickPhoto()}catch(n){return/cancel|취소/i.test(String(n))||await e.show(g,"\uC0AC\uC9C4\uC744 \uAC00\uC838\uC624\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. Scriptable\uC758 \uC0AC\uC9C4 \uC811\uADFC \uAD8C\uD55C\uC744 \uD655\uC778\uD558\uC138\uC694."),!1}if(!o)return!1;let i=await t.call("add","\uC2A4\uD06C\uB9B0\uC0F7 "+(r+1),o);if(typeof i=="string"){if(!await e.confirm(g,i,"\uB2E4\uC2DC \uC120\uD0DD"))return!1;continue}if(i!==!0)throw Error("\uC0AC\uC9C4 \uC77D\uAE30 \uC2E4\uD328");if(r++,r>=2&&r<10){let n=await e.choose(g,r+"\uC7A5 \uC120\uD0DD\uB428",["\uC120\uD0DD \uC644\uB8CC","\uC0AC\uC9C4 \uCD94\uAC00"]);if(n===0)break;if(n!==1)return!1}}if(await t.call("order")!==!0)throw Error("\uC0AC\uC9C4 \uBAA9\uB85D \uD45C\uC2DC \uC2E4\uD328");return!0}async function rt(t,e,r,o){let i=0;for(;;){let n=await e.next();if(n===null||n==="encode-error")return h;if(n==="pick-photos"&&!r&&!i||i&&typeof n=="string"&&n.startsWith("iVBORw0KGgo"))return n;if(!S(n))throw Error("\uD654\uBA74 \uC751\uB2F5 \uC624\uB958");if(i&&f(n,["photo"])&&typeof n.photo=="string"&&n.photo.startsWith("iVBORw0KGgo")){try{await o.savePhoto(n.photo)}catch{if(await e.call("photoResult",!1)!==!0)return h;continue}return await e.call("photoResult",!0).catch(()=>{}),{kind:"done"}}if(!f(n,["rows"]))throw Error("\uD654\uBA74 \uC751\uB2F5 \uC624\uB958");i++;let s=await t.execute(n,i===1?{kind:"submit",sequence:1}:{kind:"retry",sequence:i});if(!s.ok)return await e.call("stop",s.error.message),{kind:"failed",error:s.error};let a=await e.call("preview",s.data);if(a===null)return h;if(a!==!0)throw Error("\uBBF8\uB9AC\uBCF4\uAE30 \uC2E4\uD328")}}async function _(t,e=tt){let r=!1;for(;;){let o;try{let i=await e.openImagePage(K);try{if(r&&!await et(i,e))return h;o=await rt(t,i,r,e)}finally{await i.close()}}catch{return await e.show(g,"\uBBF8\uB9AC\uBCF4\uAE30\uB97C \uC5F4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uC774\uBBF8\uC9C0\uB97C \uC800\uC7A5\uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4."),h}if(o==="pick-photos"){r=!0;continue}if(typeof o!="string")return o;try{return await e.exportPNG(o,"Cutz-"+Date.now()+".png")?{kind:"done"}:h}catch(i){return/cancel|취소/i.test(String(i))||await e.show(g,"PNG \uD30C\uC77C\uC744 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4."),h}}}var Y=A({validate:E,run(t,e){return I(t.rows)},interactive:_});module.exports=Y;
})();
