import type { Json } from "../../contracts/request.ts"
import { duringStartup, localHTML, localPage, payload } from "./web.ts"

export { pickPhoto, savePhoto, exportPNG } from "./photos.ts"

// 한 번에 커다란 스크립트를 평가하지 않도록 사진을 나눠 보낸다. 닫힌 창에는 더 보내지 않는다.
export async function transferImage(data: string, send: (part: string, last: boolean) => Promise<unknown>) {
  if (!data.length) throw Error("빈 사진입니다.")
  const step = 512 * 1024
  for (let i = 0; i < data.length; i += step) {
    const last = i + step >= data.length
    const received = await send(data.slice(i, i + step), last)
    if (received === null) return null
    if (last && typeof received === "string") return received
    if (received !== true) throw Error("사진 전달 실패")
  }
  return true
}

// 이미지 원본을 HTML이나 링크에 넣지 않는다. 한 번에 한 장씩 전달하고 화면을 닫으면
// 사용자 응답을 기다리는 작업도 끝낸다. Scriptable 기본 창을 이용한 파일 선택과 저장은 화면 밖에서만 수행한다.
export async function openImagePage(page: {
  body: string; style: string; script: string; fullscreen?: boolean; shareFiles?: boolean
}) {
  const view = new WebView()
  // 첫 화면을 그리거나 입력을 기다리는 동안 WebView에 콜백을 걸어 두지 않는다.
  // 일회용 링크는 읽을 값이 있다는 신호만 보낸다. 사진과 행 데이터는 링크에 싣지 않는다.
  function listen() {
    let url = ""
    const ready = new Promise<true>((resolve) => {
      url = localPage(view, ["read"], () => resolve(true))[0]
    })
    return { url, ready }
  }
  let channel = listen()
  const html = localHTML({ style: page.style, body: page.body, script: `
document.currentScript.remove()
let url=${payload(channel.url)}, pending
function send(value){
  // 이전 메시지를 읽기 전에는 새 메시지로 덮어쓰거나 같은 링크를 다시 보내지 않는다.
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
${page.script}
})()
` })
  await duringStartup(async () => {
    if (page.shareFiles) {
      // Web Share는 보안 컨텍스트가 필요하다. HTML은 로컬에서 공급하고 첫 문서에만
      // 일회용 기준 주소를 허용한다. 이후 요청에는 기존 링크 검사와 CSP를 그대로 적용한다.
      const base = "https://" + UUID.string().toLowerCase() + ".invalid/"
      const allow = view.shouldAllowRequest
      let initial = true
      view.shouldAllowRequest = request => {
        if (!initial || request.url !== base) return allow(request)
        initial = false
        return true
      }
      try {
        await view.loadHTML(html, base)
      } finally {
        view.shouldAllowRequest = allow
      }
    } else await view.loadHTML(html)
    if ((await view.evaluateJavaScript('typeof editor==="object" && !!editor', false)) !== true)
      throw Error("화면 준비 실패")
  })
  let dismissed: Promise<null> | undefined
  let closed = false
  let reading = false
  function evaluate(code: string) {
    if (!dismissed || closed) return Promise.resolve(null)
    return Promise.race([dismissed, view.evaluateJavaScript(code, false)])
  }
  return {
    call(method: string, ...args: Json[]) {
      if (closed) return Promise.resolve(null)
      const code = `editor[${payload(method)}](...${payload(args)})`
      // 사진 보관함에서 한 장씩 가져올 때만 표시 전에 비동기 디코딩을 기다린다.
      if (dismissed) return evaluate(code)
      return duringStartup(() => view.evaluateJavaScript(
        `Promise.resolve().then(()=>${code}).then(completion,()=>completion(null))`, true,
      ))
    },
    async next() {
      if (closed) return null
      if (reading) throw Error("이미 화면 응답을 기다리고 있습니다.")
      reading = true
      try {
        dismissed ??= view.present(page.fullscreen ?? false).then(() => {
          closed = true
          return null
        })
        if (!await Promise.race([dismissed, channel.ready]) || closed) return null
        channel = listen()
        return await evaluate(`take(${payload(channel.url)})`)
      } finally {
        reading = false
      }
    },
    async close() {
      // 닫힌 WebView는 더 이상 평가할 수 없다. 문서 정리는 pagehide에서 끝낸다.
      closed = true
      await dismissed
    },
  }
}
