import type { Json } from "../../contracts/request.ts"
import { duringStartup, localPage, payload } from "./web.ts"

declare const Image: { fromData(data: Data): unknown }
declare const Photos: { fromLibrary(): Promise<unknown>; save(image: unknown): void }

export async function pickPhoto(): Promise<string | null> {
  const image = await Photos.fromLibrary()
  if (!image) return null
  const encoder = Data as typeof Data & { fromPNG(image: unknown): { toBase64String(): string } }
  return encoder.fromPNG(image).toBase64String()
}

function pngData(base64: string) {
  if (!base64.startsWith("iVBORw0KGgo")) throw Error("PNG 형식 오류")
  const data = Data.fromBase64String(base64)
  if (!data) throw Error("PNG 변환 실패")
  return data
}

export async function savePhoto(base64: string) {
  const image = Image.fromData(pngData(base64))
  if (!image) throw Error("사진 변환 실패")
  await Photos.save(image)
}

export async function exportPNG(base64: string, name: string) {
  const paths = await DocumentPicker.exportData(pngData(base64), name)
  return !!paths?.length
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
  const html = `<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>${page.style}</style></head><body>${page.body}
<script>
document.currentScript.remove()
let url=${payload(channel.url)}, pending
function send(value){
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
  url=next
  const {value,resolve}=pending
  pending=undefined
  resolve()
  return value
}
function dispose(){
  pending=undefined
  editor=undefined
  document.body.replaceChildren()
}
window.addEventListener("pagehide",dispose,{once:true})
let editor=(()=>{
${page.script}
})()
</script></body></html>`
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
      await view.loadHTML(html, base)
      view.shouldAllowRequest = allow
    } else await view.loadHTML(html)
    if ((await view.evaluateJavaScript('typeof editor==="object" && !!editor', false)) !== true)
      throw Error("화면 준비 실패")
  })
  let dismissed: Promise<null> | undefined
  let closed = false
  function evaluate(code: string) {
    if (!dismissed || closed) return Promise.resolve(null)
    return Promise.race([dismissed, view.evaluateJavaScript(code, false)])
  }
  return {
    call(method: string, ...args: Json[]) {
      const code = `editor[${payload(method)}](...${payload(args)})`
      // 사진 보관함에서 한 장씩 가져올 때만 표시 전에 비동기 디코딩을 기다린다.
      if (dismissed) return evaluate(code)
      return duringStartup(() => view.evaluateJavaScript(
        `Promise.resolve().then(()=>${code}).then(completion,()=>completion(null))`, true,
      ))
    },
    async next() {
      dismissed ??= view.present(page.fullscreen ?? false).then(() => {
        closed = true
        return null
      })
      if (!await Promise.race([dismissed, channel.ready]) || closed) return null
      channel = listen()
      return evaluate(`take(${payload(channel.url)})`)
    },
    async close() {
      // 닫힌 WebView는 더 이상 평가할 수 없다. 문서 정리는 pagehide에서 끝낸다.
      await dismissed
    },
  }
}
