import type { Dashboard, Dialogs, QuantityPrompt, Shortcuts } from "../core/contracts.ts"
import { ensure, CutzError } from "../core/errors.ts"
import { dictionary, inRange, isId } from "../core/validation.ts"
import { nativeQuantities } from "../manager/ui/forms.ts"
import { basicCommand } from "./basic.ts"
import { quantityPage } from "./quantities.ts"

type MenuMode = "tools" | "basic" | "web"

// 화면 표시와 입력 대기를 분리한다. 콜백을 연결하기 직전에 누른 버튼도 한 번만 전달한다.
function render(data: unknown) {
  return `(function(q){
    const port=window.cutzReply={value:null,notify:null,type:q.type}
    window.Cutz.receive(q,function(answer){
      port.value=JSON.stringify(answer)
      if(port.notify)port.notify(port.value)
    })
    const ready=q.type==="model"
      ? document.querySelector("#app h1") && document.querySelectorAll("nav button").length>0
      : document.querySelector("#overlay [role=dialog]")
    return ready?"ready":"empty"
  })(${JSON.stringify(data)})`
}
const listen = `(function(done){
  const port=window.cutzReply
  if(port.value!==null)done(port.value)
  else port.notify=function(value){done(value)}
})(completion)`

// 표시 전 DOM이 준비됐어도 실제로 창을 붙일 때 문서가 초기화될 수 있다.
const firstFrame = `(function(done){
  requestAnimationFrame(function(){
    requestAnimationFrame(function(){
      if(!window.cutzReply)return done("reset")
      const heading=document.querySelector("#app h1"), button=document.querySelector("nav button")
      const visible=el=>el && el.getBoundingClientRect().height>0
      if(window.cutzReply.type==="quantities")return done(visible(document.querySelector("#overlay [role=dialog]"))?"ready":"empty")
      done(visible(heading) && visible(button)?"ready":"empty")
    })
  })
})(completion)`

// 최초 로딩과 응답 연결만 제한한다. 메뉴 탐색과 사용자 입력은 시간 제한이 없다.
export async function duringStartup(load: () => Promise<void>) {
  if (typeof Timer === "undefined") return load()
  let timer: Timer | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = Timer.schedule(5000, false, () => reject(new Error("Manager 화면 준비 시간 초과")))
  })
  try {
    await Promise.race([load(), timeout])
  } finally {
    timer?.invalidate()
  }
}

async function checkFrame(view: WebView, data: unknown) {
  let result = await view.evaluateJavaScript(firstFrame, true)
  if (result === "reset") {
    ensure((await view.evaluateJavaScript(render(data), false)) === "ready")
    result = await view.evaluateJavaScript(firstFrame, true)
  }
  ensure(result === "ready")
}

// WebView는 선택값만 전달한다. 동작, 경로, URL은 검증된 목록에서 호스트가 다시 구한다.
function present(html: string, native: Dialogs, mode: MenuMode | "picker"): Dashboard {
  let basic = mode === "basic" || mode === "tools"
  let view: WebView | undefined
  let end: Promise<null> | undefined
  let closed = false
  let stage = "화면 불러오기"
  async function finishPage(message: string) {
    if (!closed && view) await view.evaluateJavaScript("window.Cutz.finish(" + JSON.stringify(message) + ")", false)
  }
  async function exchange(data: unknown, fallback?: () => Promise<void>) {
    if (closed) return null
    try {
      if (!view) {
        const page = new WebView()
        view = page
        await duringStartup(async () => {
          await page.loadHTML(html)
          stage = "첫 화면 그리기"
          ensure((await page.evaluateJavaScript(render(data), false)) === "ready")
          stage = "응답 연결"
          ensure((await page.evaluateJavaScript('completion("ok")', true)) === "ok")
        })
        stage = "화면 열기"
        end = page.present(false).then(() => {
          closed = true
          return null
        })
        const dismissed = end
        await duringStartup(async () => {
          await Promise.race([checkFrame(page, data), dismissed])
        })
        if (closed) return null
      } else {
        stage = "화면 갱신"
        ensure(end)
        const ready = await Promise.race([view.evaluateJavaScript(render(data), false), end])
        if (closed) return null
        ensure(ready === "ready")
        // 단독 수량 선택기에서는 결과를 표시한 뒤 Scriptable의 닫기만 기다린다.
        if (mode === "picker") return await end
      }
      const result = await Promise.race([view.evaluateJavaScript(listen, true), end])
      if (closed) return null
      ensure(typeof result === "string")
      return JSON.parse(result) as unknown
    } catch {
      if (closed) return null
      if (end) {
        // 이미 열린 화면 뒤에 Alert를 띄우지 않는다. 진행 중이던 입력은 취소한다.
        const message = "응답을 받을 수 없습니다. 이 화면을 닫으면 기본 메뉴가 열립니다."
        void finishPage(message).catch(() => {})
        await end.catch(() => {})
      }
      closed = false
      basic = true
      Object.assign(ui, native)
      if (fallback) await fallback()
      else if (mode !== "picker") await native.show("Cutz Manager", stage + " 단계에서 문제가 생겨 기본 메뉴로 전환합니다.")
      return null
    }
  }
  const web: Dialogs = {
    async quantities(prompt) {
      const input = await exchange({ type: "quantities", ...prompt })
      if (basic) return nativeQuantities(native, prompt)
      if (input === null) return
      ensure(dictionary(input), "INVALID_INPUT")
      return { input, show: web.show }
    },
    async choose(title, message, actions) {
      const answer = await exchange({ type: "choose", title, message, actions })
      return typeof answer === "number" && Number.isInteger(answer) && answer >= 0 && answer < actions.length
        ? answer
        : -1
    },
    async confirm(title, message, action, destructive) {
      return (await exchange({ type: "confirm", title, message, action, destructive })) === true
    },
    async show(title, message, image) {
      const fallback = image || mode === "picker" ? () => native.show(title, message) : undefined
      await exchange({ type: "show", title, message, image }, fallback)
    },
    async number(title, field, value) {
      const text = await exchange({ type: "number", title, message: field.label, field, value })
      if (typeof text !== "string" || !text.trim()) return
      const n = Number(text)
      ensure(inRange(n, field), "INVALID_INPUT")
      return n
    },
    async multiline(title, initial) {
      const message = initial === undefined ? "한 줄에 하나씩 입력하세요." : "내용을 입력하세요."
      const value = await exchange({ type: "multiline", title, message, value: initial })
      if (typeof value === "string" && value.trim()) return value
      return undefined
    },
  }
  const ui = { ...native }
  if (mode === "picker") Object.assign(ui, web)
  return {
    ui,
    get closed() {
      return closed
    },
    // 기본 메뉴도 Manager와 함께 갱신한다. 이전 Manager로 복원하면 시작 코드의 메뉴를 사용한다.
    async next(model, menu = basicCommand) {
      if (closed) return null
      if (basic) return menu(native, model, mode === "tools")
      const command = await exchange({ type: "model", model })
      if (basic) return menu(native, model, false)
      Object.assign(ui, web)
      return command
    },
    async finish(message) {
      if (basic) return native.show("Cutz Manager", message)
      await finishPage(message)
      await end
    },
  }
}

export function presentQuantities(native: Dialogs, prompt: QuantityPrompt) {
  return present(quantityPage, native, "picker").ui.quantities!(prompt)
}

export function shortcuts(platform: { ui: Dialogs }, mode: MenuMode = "web"): Shortcuts {
  return {
    async present(html) {
      const panel = present(html, platform.ui, mode)
      // 복구와 개발 파일 가져오기에서도 같은 WebView 안에서 승인한다.
      platform.ui = panel.ui
      return panel
    },
    open: (url) => Safari.open(url),
    copyModuleID(id) {
      ensure(isId(id), "INVALID_INPUT")
      Pasteboard.copyString(id)
    },
    async save(name, bytes) {
      try {
        const result = await DocumentPicker.exportData(Data.fromBytes(Array.from(bytes)), name)
        return Array.isArray(result) && result.length > 0
      } catch {
        throw new CutzError(
          "VERIFY_FAILED",
          "파일 저장을 취소했거나 완료할 수 없습니다. 파일 앱에서 저장 위치를 확인하세요."
        )
      }
    },
    async inventory(name, names) {
      try {
        const callback = new CallbackURL("shortcuts://x-callback-url/run-shortcut")
        callback.addParameter("name", name)
        // Mac에서 공유한 한글 이름은 자모가 분리된 형태로 저장될 수도 있다.
        const variants = new Set(names.flatMap(n => [n.normalize("NFC"), n.normalize("NFD")]))
        const pattern = [...variants].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")
        callback.addParameter("input", "text")
        callback.addParameter("text", pattern)
        const result = await callback.open()
        ensure(typeof result?.result === "string" && result.result.length <= 32000)
        return result.result.split(/\r?\n/).map((s) => s.trim().normalize("NFC"))
      } catch {
        throw new CutzError("VERIFY_FAILED", "‘Cutz 목록 확인’ 단축어를 먼저 추가하고 실행을 허용하세요.")
      }
    },
  }
}
