import { frame, gifParts, quantize } from "./gif.ts"
import { layout, style } from "./layout.ts"
import { maxPhotos, maxSide, order } from "./playback.ts"

export function editor(files = 0) {
  const script = String.raw`
const order=${order},quantize=${quantize},frame=${frame},gifParts=${gifParts}
const nativeCount=${files}, $=selector=>document.querySelector(selector)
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
    const ratio=Math.min(1,${maxSide}/Math.max(image.width,image.height))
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
  if(files.length<2||files.length>${maxPhotos})return problem("사진을 2~${maxPhotos}장 선택하세요.")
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
`
  return { script, body: layout(!!files), style, shareFiles: true }
}
