import { imageReceiver } from "../../sdk/ui/image-script.ts"
import { body, style } from "./layout.ts"
import { pixels } from "./pixels.ts"
import { png } from "./png.ts"

const script = String.raw`
${imageReceiver}
${pixels}
${png}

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
`

export const editor = { body, style, script }
