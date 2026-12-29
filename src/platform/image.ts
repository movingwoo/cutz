import type { ResultImage } from "../core/contracts.ts"

// 두 화면에서 같은 DOM을 만든다. 모듈의 연출 CSS는 결과 영역 안에서만 적용한다.
export const imageRenderer = String.raw`
function showResultImage(host,image,message){
  const root=host.attachShadow({mode:"open"})
  const style=document.createElement("style")
  style.textContent=[
    ":host{display:block;text-align:center;overflow:hidden;border-radius:22px}",
    "figure{position:relative;overflow:hidden;margin:0 auto;width:fit-content;max-width:100%;border-radius:22px}",
    "img{display:block;width:auto;height:auto;max-width:100%;max-height:var(--image-height,58vh)}",
    "p{margin:0;padding:32px 8px;font-size:26px;font-weight:700}",
    image.css || "",
    "@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}figure::before,figure::after{content:none!important}}"
  ].join("\n")
  const status=document.createElement("p")
  status.setAttribute("role","status")
  status.textContent="…"
  root.append(style,status)
  const img=new Image()
  const timer=setTimeout(fail,4000)
  let finished=false
  function fail(){
    if(finished)return
    finished=true
    clearTimeout(timer)
    status.textContent=message
  }
  function reveal(){
    if(finished)return
    if(!img.naturalWidth)return fail()
    finished=true
    clearTimeout(timer)
    const frame=document.createElement("figure")
    frame.append(img)
    status.replaceWith(frame)
  }
  img.alt=message
  img.onerror=fail
  img.onload=async()=>{
    try{
      if(img.decode)await img.decode()
      // WebView를 열기 전에 이미지가 준비돼도 첫 화면에서 연출을 시작한다.
      requestAnimationFrame(()=>requestAnimationFrame(reveal))
    }catch{fail()}
  }
  if(image.svg){
    // WebKit의 SVG 이미지에는 바깥 문서의 동작 줄이기 설정이 전달되지 않는다.
    const animate=image.animation&&!matchMedia("(prefers-reduced-motion:reduce)").matches
    const svg=animate?image.svg.replace("</svg>",()=>"<style>"+image.animation+"</style></svg>"):image.svg
    img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg)
  }else img.src="data:image/jpeg;base64,"+image.jpeg
}
`

export function imagePage(title: string, message: string, image: ResultImage) {
  const payload = JSON.stringify({ title, message, image }).replace(/</g, "\\u003c")
  return `<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:20px;color:#f7faff;
  background:radial-gradient(ellipse at 45% -20%,#26767c,transparent 66%),linear-gradient(145deg,#0a2939,#071528);
  font:16px -apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif}
main{width:min(100%,460px);min-width:0;text-align:center}
h1{font-size:clamp(23px,6vw,30px);letter-spacing:-.045em;margin:0 0 22px}
#result{box-shadow:0 12px 34px #05152555}
</style></head><body><main>${image.hideTitle ? "" : "<h1></h1>"}<div id="result"></div></main>
<script>${imageRenderer}
const data=${payload}
if(data.image.hideTitle)document.querySelector("main").setAttribute("aria-label",data.title)
else document.querySelector("h1").textContent=data.title
showResultImage(document.getElementById("result"),data.image,data.message)
</script></body></html>`
}
