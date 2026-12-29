import type { Dialogs, QuantitySelection } from "../core/contracts.ts"
import { ensure } from "../core/errors.ts"
import { inRange } from "../core/validation.ts"
import { imagePage } from "./image.ts"
import { nativeQuantities } from "../manager/ui/forms.ts"
import { duringStartup } from "./web.ts"
import { quantityTable } from "./quantity-table.ts"

function dialog(title: string, message: string) {
  const alert = new Alert()
  alert.title = title
  alert.message = message
  return alert
}

const textResult: QuantitySelection["show"] = async (title, message, image) => {
  const alert = dialog(title, message)
  alert.addAction("확인")
  if (image?.repeat) alert.addAction(image.repeat.label)
  return (await alert.presentAlert()) === 1 && image?.repeat ? "repeat" : undefined
}

// 같은 선택의 결과만 한 창에서 교체한다. 창을 닫으면 대기 중인 반복 요청도 끝난다.
function resultDialog(): QuantitySelection["show"] {
  let view: WebView | undefined
  let end: Promise<void> | undefined
  let round = 0
  let closed = false
  let textOnly = typeof WebView === "undefined"
  return async (title, message, image) => {
    if (closed) return
    if (textOnly || (!view && !image)) return textResult(title, message, image)
    try {
      const page = view ??= new WebView()
      let repeat: Promise<"repeat"> | undefined
      let url: string | undefined
      if (image?.repeat) {
        // 첫 화면을 그리는 동안 evaluateJavaScript를 호출하지 않는다. 내부 링크는 창 밖으로 보내지 않는다.
        url = "cutz-result://repeat/" + ++round
        repeat = new Promise(resolve => {
          page.shouldAllowRequest = request => {
            if (!request.url.startsWith("cutz-result:")) return true
            if (!closed && request.url === url) resolve("repeat")
            return false
          }
        })
      }
      const load = duringStartup(() => page.loadHTML(imagePage(title, message, image, url)))
      if (end) await Promise.race([load, end])
      else {
        await load
        end = page.present(false).then(() => { closed = true })
      }
      if (repeat && !closed) {
        const action = await Promise.race([end, repeat])
        if (!closed && action === "repeat") return action
      }
      // 단독 수량 선택기를 포함해 반복 요청이 없는 결과를 표시한 뒤에는 Scriptable의 닫기만 기다린다.
      await end
    } catch {
      // 이미 뽑은 결과를 기본 창에 한 번만 표시한다.
      await end?.catch(() => {})
      if (closed) return
      textOnly = true
      return textResult(title, message, image)
    }
  }
}

export const dialogs: Dialogs = {
  async choose(title, message, actions) {
    const alert = dialog(title, message)
    for (const label of actions) alert.addAction(label)
    alert.addCancelAction("취소")
    return alert.presentSheet()
  },
  async confirm(title, message, action, destructive) {
    const alert = dialog(title, message)
    if (destructive) alert.addDestructiveAction(action)
    else alert.addAction(action)
    alert.addCancelAction("취소")
    return (await alert.presentAlert()) === 0
  },
  async show(title, message, image) {
    await resultDialog()(title, message, image)
  },
  async quantities(prompt) {
    if (typeof UITable !== "undefined" && typeof UITableRow !== "undefined") {
      try {
        const input = await quantityTable(prompt)
        return input ? { input, show: resultDialog() } : undefined
      } catch {
        // 표를 열지 못한 기기에서도 종류와 개수를 기본 메뉴로 선택할 수 있다.
      }
    }
    return nativeQuantities(dialogs, prompt, textResult)
  },
  async number(title, field, value) {
    while (true) {
      const alert = dialog(title, `${field.label} · ${field.min} ~ ${field.max}`)
      alert.addTextField(field.label, value === undefined ? "" : String(value))
      alert.addAction("확인")
      alert.addCancelAction("취소")
      if ((await alert.presentAlert()) !== 0) return undefined
      const text = alert.textFieldValue(0).trim()
      if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(text) && inRange(Number(text), field)) return Number(text)
      await dialogs.show("잘못된 입력", `${field.min} 이상 ${field.max} 이하의 숫자를 입력하세요.`)
    }
  },
  async multiline(title, initial) {
    if (initial !== undefined) {
      const alert = dialog(title, "")
      alert.addTextField("", initial)
      alert.addAction("실행")
      alert.addCancelAction("취소")
      if ((await alert.presentAlert()) !== 0) return undefined
      const text = alert.textFieldValue(0)
      return text.trim() ? text : undefined
    }
    const web = new WebView()
    await web.loadHTML(`<!doctype html><html lang="ko"><meta name="viewport" content="width=device-width, initial-scale=1">
      <style>:root{color-scheme:light dark}body{margin:20px;font:17px -apple-system}
      textarea{width:100%;height:55vh;font:inherit;line-height:1.6;padding:12px;border:1px solid #8888;
      border-radius:12px;box-sizing:border-box}</style>
      <p>여러 줄로 입력하고 화면을 닫으세요. 빈칸으로 닫으면 취소됩니다.</p>
      <textarea id="text" autofocus></textarea></html>`)
    await web.present()
    const value = await web.evaluateJavaScript('document.getElementById("text").value', false)
    ensure(typeof value === "string", "INVALID_INPUT")
    if (value && (await dialogs.confirm(title, value, "실행"))) return value
    return undefined
  },
}
