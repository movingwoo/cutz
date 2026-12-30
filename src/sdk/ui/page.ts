import type { Json } from "../../contracts/request.ts"
import { duringStartup, localHTML, localPage, payload } from "./web.ts"

// 마크업, 스타일, 스크립트는 모듈의 고정 소스다. 실행값은 data로만 전달한다.
// complete()는 완료를 한 번 기록한다. 사용자가 직접 닫을 때까지 화면을 유지한다.
export async function presentLocalPage(page: {
  body: string
  style: string
  script: string
  data: Json
}): Promise<"completed" | "closed" | "unavailable"> {
  let completed = false
  try {
    const view = new WebView()
    const [url] = localPage(view, ["complete"], () => {
      completed = true
    })
    const html = localHTML({ style: page.style, body: page.body, script: `
document.currentScript.remove()
window.addEventListener("pagehide",()=>document.body.replaceChildren(),{once:true})
;((data,complete)=>{
${page.script}
})(${payload(page.data)},()=>{
  const link=document.createElement("a")
  link.hidden=true
  link.href=${payload(url)}
  document.body.append(link)
  link.click()
  link.remove()
})
document.documentElement.dataset.ready="1"
` })
    await duringStartup(async () => {
      await view.loadHTML(html)
      if ((await view.evaluateJavaScript('document.documentElement.dataset.ready==="1"', false)) !== true)
        throw Error("화면 준비 실패")
    })
    await view.present(false)
    return completed ? "completed" : "closed"
  } catch {
    return completed ? "completed" : "unavailable"
  }
}
