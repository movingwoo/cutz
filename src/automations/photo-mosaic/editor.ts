import { imageReceiver, visibleImagePage } from "../../sdk/ui/image-script.ts"
import { body, style } from "./layout.ts"
import { pixels } from "./pixels.ts"

const script = String.raw`
${imageReceiver}
${visibleImagePage}
${pixels}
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
`
export const editor = { body, style, script, fullscreen: true }
