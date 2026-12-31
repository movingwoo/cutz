(() => {
function k(e,t,n){return typeof e=="number"&&Number.isSafeInteger(e)&&e>=t&&e<=n}function A(e){return Object.freeze(e)}function w(e){if(!e||typeof e!="object"||Array.isArray(e))return!1;let t=Object.getPrototypeOf(e);return t===null||Object.getPrototypeOf(t)===null&&t.constructor?.name==="Object"}function T(e,t=new Set){if(e===null||typeof e=="string"||typeof e=="boolean")return!0;if(typeof e=="number")return Number.isFinite(e);if(!w(e)&&!Array.isArray(e)||t.has(e)||Object.getOwnPropertySymbols(e).length)return!1;let n=Object.keys(e);if(Array.isArray(e)&&(e.length!==n.length||n.some((a,o)=>a!==String(o)))||Object.getOwnPropertyNames(e).length!==n.length+Number(Array.isArray(e)))return!1;t.add(e);let i=n.every(a=>T(Object.getOwnPropertyDescriptor(e,a)?.value,t));return t.delete(e),i}var D=e=>w(e)&&T(e);function b(e,t){return Object.keys(e).length===t.length&&t.every(n=>Object.prototype.hasOwnProperty.call(e,n))}var C=String.raw`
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
`,E=String.raw`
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
`,R=String.raw`
function createCanvas(width,height){
  const c=document.createElement("canvas")
  c.width=width
  c.height=height
  return c
}
`,oe=String.raw`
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
`;var g={min:8,max:256,initial:24},L=String.raw`
${R}
let image, width, height, grid, gridSize, transparent
function buffer(w,h,read=false){
  const c=createCanvas(w,h)
  const ctx=c.getContext("2d",{willReadFrequently:read})
  if(!ctx)throw Error("캔버스 준비 실패")
  return ctx
}
function free(canvas){
  canvas.width=canvas.height=1
}

// 원본 왼쪽 위에 격자를 고정한다. 끝에 남는 칸도 사진 안의 픽셀만 평균 내고,
// 투명한 부분 뒤의 색이 비치지 않도록 알파값을 반영한다.
function mosaic(size){
  if(grid&&gridSize===size)return grid
  const cols=Math.ceil(width/size),rows=Math.ceil(height/size)
  const next=buffer(cols,rows),cells=next.createImageData(cols,rows)
  // 세 가지 칸 크기의 공배수였던 192줄을 기준으로 현재 칸 크기의 정수 배만 읽는다.
  // 192px보다 큰 칸도 다음 줄 묶음까지 걸치지 않게 한 줄의 칸을 통째로 읽는다.
  const stripHeight=Math.min(height,Math.max(1,Math.floor(192/size))*size)
  const strip=buffer(width,stripHeight,true)
  transparent=false
  try{
    for(let top=0;top<height;top+=stripHeight){
      const h=Math.min(stripHeight,height-top)
      strip.clearRect(0,0,width,h)
      strip.drawImage(image,0,top,width,h,0,0,width,h)
      const src=strip.getImageData(0,0,width,h).data
      for(let y=0;y<h;y+=size){
        const endY=Math.min(y+size,h)
        for(let x=0;x<width;x+=size){
          const endX=Math.min(x+size,width)
          let r=0,g=0,b=0,a=0
          for(let row=y;row<endY;row++){
            const end=(row*width+endX)*4
            for(let p=(row*width+x)*4;p<end;p+=4){
              const alpha=src[p+3]
              r+=src[p]*alpha
              g+=src[p+1]*alpha
              b+=src[p+2]*alpha
              a+=alpha
            }
          }
          const offset=((top+y)/size*cols+x/size)*4
          if(a<255*(endX-x)*(endY-y))transparent=true
          if(a){
            cells.data[offset]=r/a
            cells.data[offset+1]=g/a
            cells.data[offset+2]=b/a
            cells.data[offset+3]=a/((endX-x)*(endY-y))
          }
        }
      }
    }
    next.putImageData(cells,0,0)
    if(grid)free(grid)
    gridSize=size
    grid=next.canvas
    return grid
  }finally{
    free(strip.canvas)
  }
}

// 사각형과 같은 방향으로 경로를 그려 겹친 곳도 한 번만 가린다.
// 입력 간격이 멀어도 두 점 사이를 반원으로 끝나는 선으로 이어 빈틈을 없앤다.
function trace(ctx,{points,radius}){
  const first=points[0]
  if(points.length===1){
    ctx.moveTo(first.x+radius,first.y)
    ctx.arc(first.x,first.y,radius,0,2*Math.PI)
    ctx.closePath()
    return
  }
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    const angle=Math.atan2(b.y-a.y,b.x-a.x)-Math.PI/2
    ctx.moveTo(b.x+radius*Math.cos(angle),b.y+radius*Math.sin(angle))
    ctx.arc(b.x,b.y,radius,angle,angle+Math.PI)
    ctx.arc(a.x,a.y,radius,angle+Math.PI,angle+2*Math.PI)
    ctx.closePath()
  }
}

// 슬라이더 이동 중에는 원본 전체의 픽셀을 읽지 않고 축소해서 칸 색을 미리 본다.
// 오른쪽과 아래쪽에 남는 칸을 따로 축소해야 원본 기준 격자가 밀리지 않는다.
function previewGrid(size){
  const cols=Math.ceil(width/size),rows=Math.ceil(height/size)
  const ctx=buffer(cols,rows)
  const x=(cols-1)*size,y=(rows-1)*size
  if(x&&y)ctx.drawImage(image,0,0,x,y,0,0,cols-1,rows-1)
  if(y)ctx.drawImage(image,x,0,width-x,y,cols-1,0,1,rows-1)
  if(x)ctx.drawImage(image,0,y,x,height-y,0,rows-1,cols-1,1)
  ctx.drawImage(image,x,y,width-x,height-y,cols-1,rows-1,1,1)
  return ctx.canvas
}

function paint(ctx,areas,size,preview=false){
  ctx.drawImage(image,0,0)
  if(!areas.length)return
  const blocks=preview?previewGrid(size):mosaic(size)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0,0,width,height)
  ctx.clip()
  ctx.beginPath()
  for(const r of areas){
    if(r.points)trace(ctx,r)
    else ctx.rect(r.x,r.y,r.width,r.height)
  }
  ctx.clip()
  if(transparent||preview)ctx.globalCompositeOperation="copy"
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(blocks,0,0,blocks.width*size,blocks.height*size)
  ctx.restore()
  if(preview)free(blocks)
}

function encode(plan){
  if(!busy||!plan.regions.length)return false
  let output
  try{
    output=buffer(width,height)
    paint(output,plan.regions,plan.blockSize)
    const prefix="data:image/png;base64,",png=output.canvas.toDataURL("image/png")
    return png.startsWith(prefix)&&png.slice(prefix.length)
  }catch{
    return false
  }finally{
    if(output)free(output.canvas)
    if(grid)free(grid)
    image.removeAttribute("src")
    image=null
  }
}
`;function N(e){return e instanceof Error&&e.name==="AbortError"||/cancel|취소/i.test(String(e))}function _(e,t){let n=new Alert;return n.title=e,n.message=t,n}async function B(e,t,n){let i=_(e,t);return i.addAction("\uD655\uC778"),n&&i.addAction(n),await i.presentAlert()===1&&!!n}async function z(){let e=await Photos.fromLibrary();return e?X(e):null}function X(e){return Data.fromPNG(e).toBase64String()}function M(e){return typeof e=="string"&&e.startsWith("iVBORw0KGgo")}function Y(e){if(!M(e))throw Error("PNG \uD615\uC2DD \uC624\uB958");let t=Data.fromBase64String(e);if(!t)throw Error("PNG \uBCC0\uD658 \uC2E4\uD328");return t}async function P(e){let t=Image.fromData(Y(e));if(!t)throw Error("\uC0AC\uC9C4 \uBCC0\uD658 \uC2E4\uD328");await Photos.save(t)}async function S(e){if(typeof Timer>"u")return e();let t,n=new Promise((i,a)=>{t=Timer.schedule(5e3,!1,()=>a(new Error("\uD654\uBA74 \uC900\uBE44 \uC2DC\uAC04 \uCD08\uACFC")))});try{return await Promise.race([e(),n])}finally{t?.invalidate()}}function j(e,t,n){let i="cutz-action://local/"+UUID.string().toLowerCase()+"/",a=!1,o=t.map((r,c)=>i+c);return e.shouldAllowRequest=({url:r})=>{let c=o.indexOf(r);return!a&&c>=0&&(a=!0,n(c)),r==="about:blank"||r.startsWith("data:image/")},o}function y(e){return JSON.stringify(e).replace(/</g,"\\u003c")}function F(e,t=!0){return`<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${t?"img-src data:; ":""}style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>${e.style}</style></head><body>${e.body}
<script>${e.script}</script></body></html>`}async function O(e,t){if(!e.length)throw Error("\uBE48 \uC0AC\uC9C4\uC785\uB2C8\uB2E4.");let n=512*1024;for(let i=0;i<e.length;i+=n){let a=i+n>=e.length,o=await t(e.slice(i,i+n),a);if(o===null)return null;if(a&&typeof o=="string")return o;if(o!==!0)throw Error("\uC0AC\uC9C4 \uC804\uB2EC \uC2E4\uD328")}return!0}async function W(e){let t=new WebView;function n(){let s="",u=new Promise(l=>{s=j(t,["read"],()=>l(!0))[0]});return{url:s,ready:u}}let i=n(),a=F({style:e.style,body:e.body,script:`
document.currentScript.remove()
let url=${y(i.url)}, pending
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
`});await S(async()=>{if(e.shareFiles){let s="https://"+UUID.string().toLowerCase()+".invalid/",u=t.shouldAllowRequest,l=!0;t.shouldAllowRequest=h=>!l||h.url!==s?u(h):(l=!1,!0);try{await t.loadHTML(a,s)}finally{t.shouldAllowRequest=u}}else await t.loadHTML(a);if(await t.evaluateJavaScript('typeof editor==="object" && !!editor',!1)!==!0)throw Error("\uD654\uBA74 \uC900\uBE44 \uC2E4\uD328")});let o,r=!1,c=!1;function d(s){return!o||r?Promise.resolve(null):Promise.race([o,t.evaluateJavaScript(s,!1)])}return{call(s,...u){if(r)return Promise.resolve(null);let l=`editor[${y(s)}](...${y(u)})`;return o?d(l):S(()=>t.evaluateJavaScript(`Promise.resolve().then(()=>${l}).then(completion,()=>completion(null))`,!0))},async next(){if(r)return null;if(c)throw Error("\uC774\uBBF8 \uD654\uBA74 \uC751\uB2F5\uC744 \uAE30\uB2E4\uB9AC\uACE0 \uC788\uC2B5\uB2C8\uB2E4.");c=!0;try{return o??(o=t.present(e.fullscreen??!1).then(()=>(r=!0,null))),!await Promise.race([o,i.ready])||r?null:(i=n(),await d(`take(${y(i.url)})`))}finally{c=!1}},async close(){r=!0,await o}}}var $="#007AFF",H="#0062CC",I="#75BBFF",v="#BDD3F2";var f=e=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${e}"/></svg>`,q=`
<main>
  <header>
    <svg id="mark" viewBox="0 0 28 28" aria-hidden="true">
      <rect x="1" y="1" width="8" height="8" rx="2" fill="#a6deff"/>
      <rect x="11" y="1" width="7" height="7" rx="1.8" fill="#399aff"/>
      <rect x="21" y="1" width="5" height="5" rx="1.5" fill="#8ccfff"/>
      <rect x="1" y="11" width="8" height="8" rx="2" fill="#318bfb"/>
      <rect x="11" y="10" width="8" height="8" rx="2" fill="#82caff"/>
      <rect x="21" y="9" width="6" height="7" rx="1.8" fill="#2875e2"/>
      <rect x="1" y="21" width="8" height="6" rx="2" fill="#8acfff"/>
      <rect x="11" y="20" width="16" height="7" rx="2" fill="#338cff"/>
    </svg>
    <div><h1>\uBAA8\uC790\uC774\uD06C \uB3C4\uAD6C</h1><p id="size"></p></div>
    <button id="undo" disabled aria-label="\uC2E4\uD589 \uCDE8\uC18C">${f("M9 5 3 11l6 6M4 11h10a6 6 0 0 1 6 6v2")}<span>\uC2E4\uD589 \uCDE8\uC18C</span></button>
  </header>
  <div id="stage">
    <canvas aria-label="\uC0AC\uC9C4\uC5D0\uC11C \uBAA8\uC790\uC774\uD06C\uD560 \uC601\uC5ED\uC744 \uB4DC\uB798\uADF8\uD558\uC138\uC694"></canvas>
    <div id="outline" hidden><i></i><i></i><i></i><i></i></div>
    <div id="tip" hidden></div>
  </div>
  <div id="tools">
    <div id="modes" role="group" aria-label="\uC601\uC5ED \uC9C0\uC815 \uBC29\uC2DD">
      <button id="brush" aria-pressed="true">${f("M8 13 18 3a2.1 2.1 0 0 1 3 3L11 16M8 13c-5 0-3 5-6 7 5 2 9 0 9-4Z")}\uBE0C\uB7EC\uC2DC</button>
      <button id="rect" aria-pressed="false">${f("M4 5h16v14H4Z")}\uC0AC\uAC01\uD615</button>
    </div>
    <label id="width"><span>\uBE0C\uB7EC\uC2DC \uAD75\uAE30</span><input type="range" aria-label="\uBE0C\uB7EC\uC2DC \uAD75\uAE30" min="8" max="88" step="2" value="36"><i></i></label>
    <span id="hint" aria-live="polite" hidden>\uAC00\uB9B4 \uBD80\uBD84\uC744 \uB4DC\uB798\uADF8\uD558\uC138\uC694</span>
    <button id="remove" hidden aria-label="\uC601\uC5ED \uC0AD\uC81C">${f("M3 6h18M9 6V3h6v3M5 6l1.2 14a1 1 0 0 0 1 1h9.6a1 1 0 0 0 1-1L19 6M10 10v7m4-7v7")}\uC0AD\uC81C</button>
    <div id="zoom">
      <button id="out" aria-label="\uCD95\uC18C">${f("M5 12h14")}</button>
      <button id="fit" aria-label="\uD654\uBA74\uC5D0 \uB9DE\uCD94\uAE30">100%</button>
      <button id="in" aria-label="\uD655\uB300">${f("M5 12h14M12 5v14")}</button>
    </div>
  </div>
  <footer>
    <div id="strength">
      <label for="blocks">\uBAA8\uC790\uC774\uD06C \uD06C\uAE30</label>
      <input id="blocks" type="range" min="${g.min}" max="${g.max}" step="1" value="${g.initial}">
      <output for="blocks">${g.initial}px</output>
    </div>
    <button id="save" disabled>${f("M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4")}<span>\uC0AC\uC9C4\uC5D0 \uC800\uC7A5</span></button>
  </footer>
  <section role="status"><h2>\uD3B8\uC9D1 \uD654\uBA74 \uC5EC\uB294 \uC911</h2><p></p></section>
</main>`,G=`
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
[hidden]{display:none!important}
html,body{height:100%;overflow:hidden;overscroll-behavior:none}
body{margin:0;background:#09101d;color:#f6f9ff;color-scheme:dark;
  font:15px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",system-ui,sans-serif;letter-spacing:-.02em;
  -webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
main{height:100vh;height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr) auto auto;
  max-width:1140px;margin:auto;position:relative;--pad:clamp(14px,4vw,24px);
  padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  background:linear-gradient(145deg,#152643,#0d192e 42%,#101e35)}
header,button,#tools,#zoom,#width,#strength,footer{display:flex;align-items:center}
header{gap:10px;padding:10px var(--pad)}
h1,h2,p{margin:0}
h1{font-size:19px;font-weight:720;letter-spacing:-.045em}
#mark{width:29px;stroke:none}
#size{font-size:12px;color:${v};font-variant-numeric:tabular-nums;margin-top:2px}
button{font:inherit;color:inherit;border:0;appearance:none;padding:0 10px;min-height:44px;min-width:44px;
  cursor:pointer;touch-action:manipulation;border-radius:12px;font-weight:620;white-space:nowrap;
  background:transparent;justify-content:center;gap:6px}
button:disabled{cursor:default;opacity:.42}
button:focus-visible{outline:2px solid #aadaff;outline-offset:1px}
button:active:enabled{filter:brightness(.82)}
svg{display:block;width:20px;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.9}
#undo{margin-left:auto;font-size:14px;color:${v};background:#aaccff12}
#stage{position:relative;overflow:hidden;min-height:0;touch-action:none;cursor:crosshair;
  background:radial-gradient(#788faf24 1px,transparent 1px) 50% 50%/15px 15px,#060e1b}
canvas{display:block;width:100%;height:100%;pointer-events:none}
#outline{position:absolute;pointer-events:none;box-shadow:0 0 0 2px white,0 0 0 3px #0624509c}
#outline i{position:absolute;width:14px;height:14px;border:2px solid white;border-radius:50%;
  background:${$};box-shadow:0 1px 4px #001638aa}
#outline i:nth-child(odd){left:-7px}
#outline i:nth-child(even){right:-7px}
#outline i:nth-child(-n+2){top:-7px}
#outline i:nth-child(n+3){bottom:-7px}
#tip{position:absolute;pointer-events:none;border:2px solid white;border-radius:50%;transform:translate(-50%,-50%);
  box-shadow:0 0 0 1px #06122bc9,inset 0 0 0 1px #06122bc9}
#tools{gap:10px;padding:6px var(--pad);font-size:14px;color:${v};border-bottom:1px solid #cadfff19}
#modes{display:flex;background:#050f20aa;padding:3px;border-radius:14px}
#modes button{flex:1;font-size:14px;border-radius:11px}
#modes button[aria-pressed=true]{color:#fff;background:#234e82;box-shadow:inset 0 0 0 1px #509afa}
#modes svg{width:17px}
#width,#strength{gap:10px;min-width:0;min-height:44px;white-space:nowrap;font-size:14px}
#width{flex:1;max-width:390px}
input[type=range]{min-width:0;flex:1;accent-color:${I};height:44px;margin:0;touch-action:none}
#width i{display:grid;width:24px;place-items:center}
#width i::before{content:"";width:var(--diameter);height:var(--diameter);border-radius:50%;background:${I}}
#hint{word-break:keep-all;min-height:44px;display:flex;align-items:center}
#remove{color:#ffadaf;font-size:14px;padding:0 6px}
#remove svg{width:17px}
#zoom{margin-left:auto;color:#e7f2ff}
#fit{padding:0 2px;font-size:13px;font-variant-numeric:tabular-nums;min-width:48px}
#fit:disabled{opacity:.9}
footer{gap:16px;flex-direction:column;align-items:stretch;padding:14px var(--pad) 16px}
#strength{font-weight:600}
#strength output{width:56px;padding:5px 0;border-radius:8px;text-align:center;font-variant-numeric:tabular-nums;
  color:#c9e8ff;background:#234e82}
#save{background:linear-gradient(105deg,${$},${H});font-size:17px;min-height:50px;border-radius:14px}
#save:disabled{opacity:1;background:#233c5f;color:#a2b8d6}
section{position:absolute;inset:0;padding:26px;display:flex;flex-direction:column;align-items:center;justify-content:center;
  background:#0a172df7;text-align:center;word-break:keep-all}
h2{font-size:21px}
section p{color:${v};margin-top:12px;line-height:1.55}
@media(max-width:639px){
  #tools{display:grid;grid-template-columns:1fr auto;gap:0;padding-block:5px}
  #zoom{grid-column:2;grid-row:1}
  #width{grid-column:1/-1;max-width:none}
  #width span,#strength label{min-width:5.8em}
  #width i{width:56px}
  #remove{justify-self:end}
}
@media(max-width:379px){
  #undo span,#modes svg{display:none}
  #tools{font-size:13px;gap:0}
  #strength,#width{gap:6px;font-size:13px}
}
@media(min-width:680px){
  footer{flex-direction:row;justify-content:space-between}
  #strength{flex:1;gap:16px}
  #save{width:32%}
}
@media(max-height:530px){
  header,#tools,footer{padding-block:3px}
  header h1{font-size:16px}
  #size{margin:0}
  footer{flex-direction:row;justify-content:space-between;gap:8px}
  #strength{flex:1}
  #save{min-height:44px;font-size:15px;width:30%;max-width:280px}
}
@media(max-height:530px) and (max-width:519px){
  #strength label{position:absolute;clip-path:inset(50%)}
  #save{width:auto}
}
@media(max-height:530px) and (min-width:520px){
  #tools{display:flex;gap:10px}
  #modes svg,#width i{display:none}
}
`;var K=String.raw`
${E}
${C}
${L}
const $=selector=>document.querySelector(selector)
const stage=$("#stage"),outline=$("#outline"),canvas=$("canvas"),ctx=canvas.getContext("2d")
const undo=$("#undo"),remove=$("#remove"),save=$("#save"),status=$("section")
const brush=$("#brush"),rect=$("#rect"),diameter=$("#width input"),tip=$("#tip")
const blocks=$("#blocks"),blockLabel=$("#strength output")
const clamp=(n,min,max)=>Math.min(Math.max(n,min),max)
const history=[],points=new Map()
let regions=[],selected=-1,blockSize=blocks.valueAsNumber,busy=true,painting=true
let zoom=1,scale=1,left=0,top=0,viewW=0,viewH=0
let drag,pinch,frame,redrawTimer,loadTimer

// 창이 실제로 보인 뒤 한 번만 사진을 요청한다. WebKit이 프레임 알림을 멈춰도 진행한다.
function showPage(){
  if(!document.hidden&&stage.isConnected)layout()
}
function loading(text){
  clearTimeout(loadTimer)
  status.hidden=false
  $("h2").textContent=text
  $("section p").textContent=""
  loadTimer=setTimeout(()=>{
    if(stage.isConnected)$("section p").textContent="준비가 지연되고 있습니다. 창을 닫아도 원본은 유지됩니다."
  },15000)
}

function controls(){
  const count=regions.length
  brush.setAttribute("aria-pressed",String(painting))
  rect.setAttribute("aria-pressed",String(!painting))
  $("#width").hidden=!painting
  $("#hint").hidden=painting
  $("#hint").textContent=count?"영역 "+count+"개":"가릴 부분을 드래그하세요"
  save.disabled=busy||!count||points.size>0
  remove.hidden=selected<0
  undo.disabled=busy||!history.length
  $("#fit").textContent=Math.round(zoom*100)+"%"
  $("#out").disabled=$("#fit").disabled=zoom===1
  $("#in").disabled=zoom===8
  blocks.disabled=busy||points.size>0
  blocks.valueAsNumber=blockSize
  showBlockSize()
}

function render(){
  cancelAnimationFrame(frame)
  clearTimeout(redrawTimer)
  frame=0
  if(!image||busy||!viewW||!viewH)return
  ctx.resetTransform()
  ctx.clearRect(0,0,canvas.width,canvas.height)
  ctx.save()
  ctx.scale(canvas.width/viewW,canvas.height/viewH)
  ctx.translate(left,top)
  ctx.scale(scale,scale)
  try{
    paint(ctx,regions,blocks.valueAsNumber,blocks.valueAsNumber!==blockSize)
    if(!status.hidden){
      clearTimeout(loadTimer)
      status.hidden=true
    }
  }catch{
    return finish("사진을 처리하지 못했습니다. 더 작은 사진으로 시도하세요.")
  }finally{
    ctx.restore()
  }
  const r=regions[selected]
  outline.hidden=!r
  if(r)Object.assign(outline.style,{
    left:(left+r.x*scale)+"px",top:(top+r.y*scale)+"px",
    width:r.width*scale+"px",height:r.height*scale+"px",
  })
}
function draw(){
  if(frame)return
  frame=requestAnimationFrame(render)
  redrawTimer=setTimeout(render,100)
}
function original(p){
  return {x:(p.x-left)/scale,y:(p.y-top)/scale}
}
function place(level,anchor,target,redraw=draw){
  zoom=clamp(level,1,8)
  scale=zoom*Math.min((viewW-24)/width,(viewH-24)/height)
  function align(space,length,offset){
    return length<space?(space-length)/2:clamp(offset,space-length,0)
  }
  left=align(viewW,width*scale,target.x-anchor.x*scale)
  top=align(viewH,height*scale,target.y-anchor.y*scale)
  controls()
  redraw()
}
function center(){return {x:viewW/2,y:viewH/2}}
function layout(){
  if(!image||busy||stage.clientWidth<25||stage.clientHeight<25)return
  const anchor=viewW?original(center()):{x:width/2,y:height/2}
  if(points.size)cancel()
  tip.hidden=true
  viewW=stage.clientWidth
  viewH=stage.clientHeight
  const ratio=Math.min(window.devicePixelRatio||1,Math.sqrt(4000000/(viewW*viewH)))
  canvas.width=Math.round(viewW*ratio)
  canvas.height=Math.round(viewH*ratio)
  // 캔버스 크기를 바꾸면 픽셀이 모두 지워진다. 첫 사진과 크기 변경은 즉시 그린다.
  place(zoom,anchor,center(),render)
}
function changeZoom(level,at=center()){
  if(!busy&&!points.size)place(level,original(at),at)
}
$("#fit").onclick=()=>changeZoom(1)
$("#out").onclick=()=>changeZoom(zoom/1.5)
$("#in").onclick=()=>changeZoom(zoom*1.5)
const observer=new ResizeObserver(layout)
observer.observe(stage)
window.addEventListener("resize",layout)
document.addEventListener("visibilitychange",showPage)
window.addEventListener("pageshow",showPage)
stage.addEventListener("wheel",event=>{
  event.preventDefault()
  changeZoom(zoom*Math.exp(-event.deltaY*.003),position(event))
},{passive:false})
stage.addEventListener("gesturestart",event=>event.preventDefault())
// 사진 위에서만 아래로 그리는 손짓이 페이지 스크롤로 전달되지 않게 한다.
stage.addEventListener("touchmove",event=>{
  if(event.cancelable)event.preventDefault()
},{passive:false})

// 영역 배열과 각 사각형은 교체만 한다. 드래그가 끝나면 이전 상태 한 건만 보관한다.
function snapshot(){return {regions,selected,blockSize}}
function restore(state){
  regions=state.regions
  selected=painting?-1:state.selected
  blockSize=state.blockSize
}
function tool(useBrush){
  if(busy||points.size||painting===useBrush)return
  painting=useBrush
  selected=-1
  tip.hidden=true
  controls()
  draw()
}
brush.onclick=()=>tool(true)
rect.onclick=()=>tool(false)
function showTip(pos){
  const size=diameter.value+"px"
  Object.assign(tip.style,{left:pos.x+"px",top:pos.y+"px",width:size,height:size})
  tip.hidden=false
}
function setDiameter(){
  $("#width").style.setProperty("--diameter",(4+diameter.valueAsNumber/5)+"px")
}
setDiameter()
diameter.oninput=()=>{
  setDiameter()
  if(!points.size)showTip(center())
}
diameter.onchange=diameter.onblur=()=>{tip.hidden=true}
undo.onclick=()=>{
  if(points.size||busy||!history.length)return
  restore(history.pop())
  controls()
  draw()
}
remove.onclick=()=>{
  if(points.size||busy||selected<0)return
  history.push(snapshot())
  regions=regions.filter((_,i)=>i!==selected)
  selected=-1
  controls()
  draw()
}
function showBlockSize(){
  blockLabel.textContent=blocks.value+"px"
  blocks.setAttribute("aria-valuetext",blocks.value+"픽셀")
}
// 이동 중에는 미리보기만 바꾸고, 손을 뗄 때 한 번만 실행 취소 기록을 남긴다.
blocks.oninput=()=>{
  showBlockSize()
  draw()
}
function commitBlockSize(){
  if(busy||points.size||blockSize===blocks.valueAsNumber)return
  history.push(snapshot())
  blockSize=blocks.valueAsNumber
  controls()
  draw()
}
blocks.onchange=blocks.onblur=blocks.onpointercancel=commitBlockSize

function position(event){
  const box=stage.getBoundingClientRect()
  return {x:event.clientX-box.left,y:event.clientY-box.top}
}
function pair(){
  const [a,b]=points.values()
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
}
function hit(p){
  const inside=r=>!r.points&&p.x>=r.x&&p.x<r.x+r.width&&p.y>=r.y&&p.y<r.y+r.height
  if(selected>=0&&inside(regions[selected]))return selected
  for(let i=regions.length-1;i>=0;i--)if(inside(regions[i]))return i
  return -1
}
function handle(r,p){
  if(!r)return
  const x1=r.x+r.width,y1=r.y+r.height
  const x=Math.abs(p.x-r.x)<Math.abs(p.x-x1)?r.x:x1
  const y=Math.abs(p.y-r.y)<Math.abs(p.y-y1)?r.y:y1
  const radius=Math.min(19,Math.max(7,Math.min(r.width,r.height)*scale*.4))
  if(Math.hypot(x-p.x,y-p.y)*scale<=radius)
    return {anchor:{x:x===r.x?x1:r.x,y:y===r.y?y1:r.y},corner:{x,y},start:p}
}
function rectangle(a,b){
  if(a.x===b.x||a.y===b.y)return
  const x=clamp(Math.floor(Math.min(a.x,b.x)),0,width)
  const y=clamp(Math.floor(Math.min(a.y,b.y)),0,height)
  const w=clamp(Math.ceil(Math.max(a.x,b.x)),0,width)-x
  const h=clamp(Math.ceil(Math.max(a.y,b.y)),0,height)-y
  if(w&&h)return {x,y,width:w,height:h}
}
function mark(stroke,p){
  const x=clamp(Math.round(p.x),0,width-1),y=clamp(Math.round(p.y),0,height-1)
  const prev=stroke.points[stroke.points.length-1]
  if(!prev||prev.x!==x||prev.y!==y)stroke.points.push({x,y})
}
function begin(event,pos){
  const p=original(pos),before=snapshot()
  if(event.shiftKey||event.button===1)return {pan:true,before,anchor:p}
  const outside=p.x<0||p.y<0||p.x>width||p.y>height
  if(painting){
    if(outside)return
    // 한 획을 원본 좌표로 기록한다. 확대하면 같은 굵기로 더 세밀하게 칠할 수 있다.
    const stroke={points:[],radius:Math.max(1,Math.round(diameter.valueAsNumber/(2*scale)))}
    mark(stroke,p)
    regions=[...regions,stroke]
    showTip(pos)
    return {before,stroke}
  }
  const resize=handle(regions[selected],p)
  if(resize)return {before,index:selected,...resize}
  const index=hit(p)
  selected=index
  if(index<0&&outside)return
  return {before,anchor:p,index:index<0?regions.length:index,move:index>=0}
}
function update(event){
  if(!points.has(event.pointerId))return
  const pos=position(event)
  points.set(event.pointerId,pos)
  if(points.size===2&&pinch){
    const target=pair()
    place(pinch.zoom*target.distance/pinch.distance,pinch.anchor,target)
    return
  }
  if(!drag)return
  const {anchor,before,index}=drag
  if(drag.pan)return place(zoom,anchor,pos)
  if(drag.stroke){
    mark(drag.stroke,original(pos))
    showTip(pos)
    draw()
    return
  }
  const p=original(pos),r=before.regions[index]
  let next
  if(drag.move){
    const x=clamp(r.x+Math.round(p.x-anchor.x),0,width-r.width)
    const y=clamp(r.y+Math.round(p.y-anchor.y),0,height-r.height)
    if(x!==r.x||y!==r.y)next={...r,x,y}
  }else{
    if(drag.corner){
      p.x=drag.corner.x+Math.round(p.x-drag.start.x)
      p.y=drag.corner.y+Math.round(p.y-drag.start.y)
    }
    next=rectangle(anchor,p)
    if(next&&r&&next.x===r.x&&next.y===r.y&&next.width===r.width&&next.height===r.height)next=null
  }
  regions=before.regions
  if(next){
    regions=regions.slice()
    regions[index]=next
  }
  selected=regions[index]?index:-1
  draw()
}
function cancel(){
  if(drag)restore(drag.before)
  tip.hidden=true
  points.clear()
  drag=pinch=null
  controls()
  draw()
}
stage.onpointerdown=event=>{
  if(busy||!image||event.button>1||points.size>=2)return
  event.preventDefault()
  if(event.isTrusted)stage.setPointerCapture(event.pointerId)
  const pos=position(event)
  points.set(event.pointerId,pos)
  if(points.size===1){
    drag=begin(event,pos)
  }else{
    if(drag)restore(drag.before)
    tip.hidden=true
    drag=null
    const middle=pair()
    pinch={anchor:original(middle),distance:middle.distance,zoom}
  }
  controls()
  draw()
}
stage.onpointermove=event=>{
  if(!points.size&&painting&&!busy&&event.pointerType==="mouse")showTip(position(event))
  else update(event)
}
stage.onpointerleave=()=>{tip.hidden=true}
stage.onpointerup=event=>{
  if(!points.has(event.pointerId))return
  update(event)
  tip.hidden=true
  if(drag&&regions!==drag.before.regions)history.push(drag.before)
  points.delete(event.pointerId)
  drag=pinch=null
  controls()
  draw()
}
stage.onpointercancel=stage.onlostpointercapture=event=>{
  if(points.has(event.pointerId))cancel()
}

function finish(error){
  clearTimeout(loadTimer)
  busy=true
  status.hidden=false
  status.dataset.done="true"
  $("h2").textContent=error?"저장하지 않았습니다":"사진 앱에 저장을 요청했습니다"
  $("section p").textContent=error||"이 화면을 닫고 사진 앱에서 확인하세요."
  return true
}
save.onclick=()=>{
  if(busy||points.size||!regions.length)return
  commitBlockSize()
  busy=true
  controls()
  status.hidden=false
  $("h2").textContent="사진 준비 중"
  send({width,height,regions,blockSize})
}

function ready(source){
  width=source.naturalWidth
  height=source.naturalHeight
  if(!width||!height)return finish("사진을 읽지 못했습니다. 다른 사진을 선택하세요.")
  if(grid)free(grid)
  grid=null
  regions=[]
  history.length=0
  selected=-1
  // 긴 스크린샷에서도 사진의 짧은 변을 기준으로 초기 크기를 정한다.
  blockSize=clamp(Math.round(Math.min(width,height)/40),Number(blocks.defaultValue),Number(blocks.max))
  zoom=1
  viewW=0
  image=source
  busy=false
  $("#size").textContent=width+" × "+height+" px"
  layout()
}

// 네이티브 화면으로 Promise를 돌려보내면 WKWebView가 반환값을 거부한다.
const load=receiveImage(data=>{
  busy=true
  loading("사진 표시 중")
  const source=new Image()
  source.onload=()=>{
    if(!stage.isConnected)return
    try{ready(source)}catch{finish("사진을 표시하지 못했습니다. 다른 사진을 선택하세요.")}
  }
  source.onerror=()=>{
    if(stage.isConnected)finish("사진을 읽지 못했습니다. 다른 사진을 선택하세요.")
  }
  source.src=data.startsWith("data:")?data:"data:image/png;base64,"+data
  return true
})
window.addEventListener("pagehide",()=>{
  clearTimeout(loadTimer)
  clearTimeout(redrawTimer)
  if(frame)cancelAnimationFrame(frame)
  observer.disconnect()
  document.removeEventListener("visibilitychange",showPage)
  window.removeEventListener("pageshow",showPage)
  window.removeEventListener("resize",layout)
  if(image)image.removeAttribute("src")
  if(grid)free(grid)
  free(canvas)
  image=grid=null
  history.length=regions.length=0
  points.clear()
},{once:true})
loading("편집 화면 여는 중")
whenVisible(stage,()=>{
  loading("사진 불러오는 중")
  send("ready")
})
return {load,encode,finish}
`,V={body:q,style:G,script:K,fullscreen:!0};var J="Cutz \uBAA8\uC790\uC774\uD06C \uB3C4\uAD6C",Q={pickPhoto:z,openImagePage:W,savePhoto:P,show:B},p={kind:"cancelled"},ee="\uD3B8\uC9D1 \uD654\uBA74\uC744 \uC5F4\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uC0AC\uC9C4\uC744 \uC800\uC7A5\uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4.";async function U(e,t=Q){let n;try{n=await t.pickPhoto()}catch(o){return N(o)||await t.show(J,"\uC0AC\uC9C4\uC744 \uAC00\uC838\uC624\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. Scriptable\uC758 \uC0AC\uC9C4 \uC811\uADFC \uAD8C\uD55C\uC744 \uD655\uC778\uD558\uC138\uC694."),p}if(!n)return p;let i,a="\uC0AC\uC9C4\uC744 \uD3B8\uC9D1 \uD654\uBA74\uC73C\uB85C \uC804\uB2EC\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4.";try{if(i=await t.openImagePage(V),await i.next()!=="ready")return p;let o=i,r=await O(n,(u,l)=>o.call("load",u,l));if(r===null)return p;if(r!==!0)throw Error("\uC0AC\uC9C4 \uC804\uB2EC \uC2E4\uD328");n=null;let c=await i.next();if(!D(c))return p;a="\uD3B8\uC9D1 \uC911 \uC624\uB958\uAC00 \uBC1C\uC0DD\uD588\uC2B5\uB2C8\uB2E4.";let d=await e.execute(c,{kind:"submit",sequence:1});if(!d.ok)return await i.call("finish",d.error.message),{kind:"failed",error:d.error};let s=await i.call("encode",d.data);if(s===null)return p;if(!M(s))return await i.call("finish","\uC6D0\uBCF8 \uD06C\uAE30\uB85C \uCC98\uB9AC\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. \uB354 \uC791\uC740 \uC0AC\uC9C4\uC73C\uB85C \uC2DC\uB3C4\uD558\uC138\uC694."),p;try{await t.savePhoto(s)}catch{return await i.call("finish","\uC0AC\uC9C4\uC744 \uC800\uC7A5\uD558\uC9C0 \uBABB\uD588\uC2B5\uB2C8\uB2E4. Scriptable\uC758 \uC0AC\uC9C4 \uCD94\uAC00 \uAD8C\uD55C\uC744 \uD655\uC778\uD558\uC138\uC694."),p}return await i.call("finish","").catch(()=>{}),{kind:"done"}}catch{if(i&&await i.call("finish",a).catch(()=>!1))return p}finally{await i?.close().catch(()=>{})}return await t.show(J,i?a+" \uC0AC\uC9C4\uC744 \uC800\uC7A5\uD558\uC9C0 \uC54A\uC558\uC2B5\uB2C8\uB2E4.":ee),p}var m=e=>Number.isSafeInteger(e),x={ok:!1};function te(e){let{width:t,height:n,regions:i,blockSize:a}=e;if(!b(e,["width","height","regions","blockSize"])||!m(t)||t<=0||!m(n)||n<=0||!Array.isArray(i)||!k(a,g.min,g.max))return x;let o=[];for(let r of i){if(!w(r))return x;if(b(r,["points","radius"])){if(!m(r.radius)||r.radius<=0||!Array.isArray(r.points)||!r.points.length)return x;let l=[];for(let h of r.points){if(!w(h)||!b(h,["x","y"])||!k(h.x,0,t-1)||!k(h.y,0,n-1))return x;l.push({x:h.x,y:h.y})}o.push({points:l,radius:r.radius});continue}if(!b(r,["x","y","width","height"])||!m(r.x)||!m(r.y)||!m(r.width)||r.width<0||!m(r.height)||r.height<0)return x;let c=Math.max(0,r.x),d=Math.max(0,r.y),s=Math.min(t,r.x+r.width),u=Math.min(n,r.y+r.height);s>c&&u>d&&o.push({x:c,y:d,width:s-c,height:u-d})}return o.length?{ok:!0,value:{width:t,height:n,regions:o,blockSize:a}}:x}var Z=A({validate:te,run({regions:e,blockSize:t},n){return{regions:e,blockSize:t}},interactive:U});module.exports=Z;
})();
