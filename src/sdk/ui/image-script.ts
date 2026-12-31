// 편집기의 고정 스크립트 안에서만 사용한다. 문서가 보이고 첫 화면이 연결된 뒤 한 번만 요청한다.
export const visibleImagePage = String.raw`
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
`

// 마지막 조각을 받은 뒤에만 원본을 디코딩한다. 표시 중인 창에는 즉시 동기 응답을 돌려준다.
export const imageReceiver = String.raw`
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
`

export const canvasSource = String.raw`
function createCanvas(width,height){
  const c=document.createElement("canvas")
  c.width=width
  c.height=height
  return c
}
`

export const imageSource = String.raw`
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
`
