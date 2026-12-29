import { duringStartup, localPage, payload } from "./web.ts"
import { choose } from "./dialogs.ts"
import { deepBlue, primaryBlue, screenBackground } from "./theme.ts"

export type Card = { title: string; text: string; buttons: string[] }
export function cardHTML(card: Card, urls: string[]) {
  return `<!doctype html><html lang="ko"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:24px;
  font:17px -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#f7faff;
  background:${screenBackground}}
main{text-align:center;width:min(100%,340px)}
section{position:relative;perspective:1100px;margin:0 0 26px}
article,aside{display:grid;place-items:center;padding:32px 16px;border:1px solid #ffffff45;border-radius:24px;
  min-height:min(52svh,380px);box-shadow:0 12px 24px #040f1840}
aside{position:absolute;inset:0;visibility:hidden;animation:cover .36s ease-in .06s backwards;
  background:repeating-linear-gradient(45deg,#124a9e 0px,#124a9e 8px,#1857b1 8px,#1857b1 10px);font-size:48px}
article{animation:flip .33s ease-out .42s backwards;background:#f3f7ff;color:#102443;overflow-wrap:anywhere}
h1{font-size:19px;font-weight:600;margin:0;color:${deepBlue}}strong{font-size:clamp(36px,13vw,58px);letter-spacing:-.06em}
hr{width:34px;margin:0;border:1px solid ${primaryBlue}}
button{display:block;width:100%;min-height:50px;border:0;background:none;color:white;font:inherit;cursor:pointer;
  border-radius:15px;font-weight:600;margin:8px 0;touch-action:manipulation}
button:first-child{background:${primaryBlue};font-size:19px;font-weight:700}
button:first-child:enabled:active{background:${deepBlue}}button:disabled{opacity:.45}
/* 두 면을 각각 90도씩 회전하고, 보이지 않는 면은 그리지 않는다. */
@keyframes cover{from{visibility:visible;transform:rotateY(0)}to{visibility:hidden;transform:rotateY(90deg)}}
@keyframes flip{from{visibility:hidden;transform:rotateY(-90deg)}to{visibility:visible;transform:rotateY(0)}}
@media(prefers-reduced-motion:reduce){article,aside{animation:none}}
</style><main><section><article><h1></h1><strong></strong><hr></article><aside aria-hidden="true">✳</aside></section><footer></footer></main>
<script>
const main=document.querySelector("main"), section=main.querySelector("section")
let used=false
function clear(){used=true;main.replaceChildren();main.textContent="화면을 닫아 주세요."}
function render(data,urls){
  main.querySelector("h1").textContent=data.title
  main.querySelector("strong").textContent=data.text
  const reduced=matchMedia("(prefers-reduced-motion:reduce)").matches
  data.buttons.forEach((label,index)=>{
    const b=document.createElement("button")
    b.textContent=label
    b.disabled=!reduced
    if(!reduced)setTimeout(()=>b.disabled=false,760)
    b.onclick=()=>{
      if(used||b.disabled)return
      clear()
      const a=document.createElement("a")
      a.href=urls[index]
      a.hidden=true
      document.body.append(a)
      a.click()
      a.remove()
    }
    main.querySelector("footer").append(b)
  })
}
render(${payload(card)},${payload(urls)})
document.currentScript.remove()
window.addEventListener("pagehide",clear,{once:true})
</script></html>`
}

// 닫기와 버튼 선택을 구분한다. 다음 화면에는 이전 문서와 콜백을 재사용하지 않는다.
export async function revealCard(card: Card): Promise<number | null> {
  let selection: number | null = null
  try {
    const view = new WebView()
    const urls = localPage(view, card.buttons, (index) => {
      selection = index
    })
    await duringStartup(() => view.loadHTML(cardHTML(card, urls)))
    await view.present(false)
    return selection
  } catch {
    if (selection !== null) return selection
    const action = await choose(card.title, card.text, card.buttons)
    return action < 0 ? null : action
  }
}
