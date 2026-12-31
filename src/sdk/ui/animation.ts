import { duringStartup, localHTML, localPage, payload } from "./web.ts"
import { show } from "./dialogs.ts"
import { deepBlue, primaryBlue, screenBackground } from "./theme.ts"

export type ResultImage = ({ jpeg: string } | { svg: string; animation?: string }) & {
  css?: string
  hideTitle?: boolean
  repeat?: { label: string; delayMs: number }
}

// 두 화면에서 같은 DOM을 만든다. 모듈의 연출 CSS는 결과 영역 안에서만 적용한다.
export const imageRenderer = String.raw`
function showResultImage(host,image,message,repeat){
  const root=host.shadowRoot||host.attachShadow({mode:"open"})
  const reduced=matchMedia("(prefers-reduced-motion:reduce)").matches
  const style=document.createElement("style")
  style.textContent=[
    ":host{display:block;text-align:center;overflow:hidden;border-radius:22px}",
    "figure{position:relative;overflow:hidden;margin:0 auto;width:fit-content;max-width:100%;border-radius:22px}",
    "img{display:block;width:auto;height:auto;max-width:100%;max-height:var(--image-height,58vh)}",
    "p{margin:0;padding:32px 8px;font-size:26px;font-weight:700}",
    "button{display:block;width:100%;min-height:50px;margin-top:12px;border:0;border-radius:15px;background:${primaryBlue};color:white;font:700 19px -apple-system,system-ui,sans-serif;cursor:pointer;touch-action:manipulation}",
    "button:disabled{opacity:.45;cursor:default}button:active:enabled{background:${deepBlue}}",
    image.css || "",
    "@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}figure::before,figure::after{content:none!important}}"
  ].join("\n")
  const status=document.createElement("p")
  status.setAttribute("role","status")
  status.textContent="…"
  root.replaceChildren(style,status)
  let again
  if(image.repeat&&repeat){
    again=document.createElement("button")
    again.textContent=image.repeat.label
    again.disabled=true
    again.onclick=()=>{
      if(again.disabled)return
      again.disabled=true
      repeat()
    }
    root.append(again)
  }
  const img=new Image()
  const timer=setTimeout(fail,4000)
  let finished=false,frameId,revealTimer,repeatTimer
  function clearLoad(){
    clearTimeout(timer)
    clearTimeout(revealTimer)
    if(frameId!==undefined)cancelAnimationFrame(frameId)
  }
  window.addEventListener("pagehide",()=>{
    finished=true
    clearLoad()
    clearTimeout(repeatTimer)
    img.onload=img.onerror=null
    img.removeAttribute("src")
    root.replaceChildren()
  },{once:true})
  function fail(){
    if(finished)return
    finished=true
    clearLoad()
    status.textContent=message
    if(again)again.disabled=false
  }
  function reveal(){
    if(finished)return
    if(!img.naturalWidth)return fail()
    finished=true
    clearLoad()
    const frame=document.createElement("figure")
    frame.append(img)
    status.replaceWith(frame)
    if(again){
      if(reduced)again.disabled=false
      else repeatTimer=setTimeout(()=>{again.disabled=false},image.repeat.delayMs)
    }
  }
  img.alt=message
  img.onerror=fail
  img.onload=async()=>{
    // 창이 붙기 전에 이미지가 준비되면 WebKit에서 다음 프레임 알림이 멈출 수 있다.
    // 이때도 불러온 그림을 표시한다. 먼저 완료한 경로만 결과를 공개한다.
    if(reduced)return reveal()
    revealTimer=setTimeout(reveal,200)
    try{
      if(img.decode)await img.decode()
      // WebView를 열기 전에 이미지가 준비돼도 첫 화면에서 연출을 시작한다.
      if(!finished)frameId=requestAnimationFrame(()=>{frameId=requestAnimationFrame(reveal)})
    }catch{fail()}
  }
  if(image.svg){
    // WebKit의 SVG 이미지에는 바깥 문서의 동작 줄이기 설정이 전달되지 않는다.
    const animate=image.animation&&!reduced
    const svg=animate?image.svg.replace("</svg>",()=>"<style>"+image.animation+"</style></svg>"):image.svg
    img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg)
  }else img.src="data:image/jpeg;base64,"+image.jpeg
}
`

export function imagePage(title: string, message: string, image?: ResultImage, repeatURL?: string) {
  const text = message.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  const style = `
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:20px;color:#f7faff;
  background:${screenBackground};
  font:16px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif}
main{width:min(100%,460px);min-width:0;text-align:center}
h1{font-size:clamp(23px,6vw,30px);letter-spacing:-.045em;margin:0 0 22px}
#result{box-shadow:0 12px 34px #05152555}
`
  const body = `<main>${image?.hideTitle ? "" : "<h1></h1>"}<div id="result">${text}</div></main>`
  const script = `${imageRenderer}
const data=${payload({ title, message, image, repeatURL })}
if(data.image?.hideTitle)document.querySelector("main").setAttribute("aria-label",data.title)
else document.querySelector("h1").textContent=data.title
const host=document.getElementById("result")
if(data.repeatURL){
  // 사용자가 응답 연결보다 먼저 눌러도 이번 결과의 선택을 한 번만 전달하도록 링크를 먼저 준비한다.
  const link=document.createElement("a")
  link.hidden=true
  link.href=data.repeatURL
  host.after(link)
  showResultImage(host,data.image,data.message,()=>link.click())
}else if(data.image){
  showResultImage(host,data.image,data.message)
}
`
  return localHTML({ style, body, script })
}

// 같은 선택의 결과만 한 창에서 교체한다. 창을 닫으면 대기 중인 반복 요청도 끝난다.
export function imageDialog() {
  let view: WebView | undefined
  let end: Promise<void> | undefined
  let closed = false
  let textOnly = typeof WebView === "undefined"
  return async (title: string, message: string, image: ResultImage): Promise<boolean> => {
    if (textOnly) return show(title, message, image.repeat?.label)
    if (closed) return false
    try {
      const page = (view ??= new WebView())
      let url: string | undefined
      const click = new Promise<boolean>((resolve) => {
        // 첫 화면을 그리는 동안 evaluateJavaScript를 호출하지 않는다. 내부 링크는 창 밖으로 보내지 않는다.
        url = localPage(page, image.repeat ? [image.repeat.label] : [], () => resolve(true))[0]
      })
      const load = () => page.loadHTML(imagePage(title, message, image, url))
      // 열린 창의 loadHTML은 시간 초과로 취소할 수 없다. 실제 완료·실패 또는 닫기까지 기다린다.
      if (end) await Promise.race([load(), end])
      else {
        await duringStartup(load)
        end = page.present(false).then(() => {
          closed = true
        })
      }
      if (image.repeat && !closed && (await Promise.race([click, end]))) return !closed
      await end
      return false
    } catch {
      // 이미 뽑은 결과를 기본 창에 한 번만 표시한다.
      // 먼저 닫힌 경우와 로딩 오류 후 이전 창을 닫은 경우를 구분한다.
      if (closed) return false
      await end?.catch(() => {})
      textOnly = true
      return show(title, message, image.repeat?.label)
    }
  }
}
