import { runModule } from "../core/runtime.ts"
import type { Dictionary, Platform } from "../core/contracts.ts"
import { ensure } from "../core/errors.ts"
import { metadata } from "../core/registry.ts"
import { currentState } from "../core/state.ts"
import { isId } from "../core/validation.ts"
import { form } from "../manager/ui/forms.ts"

// URL에는 고정된 기능 ID만 넣는다. 외부가 입력 본문이나 잔량을 지정할 수 없다.
export async function launch(p: Platform, query: Record<string, string>) {
  const id = query.cutz
  ensure(
    Object.keys(query).length === 1 && isId(id),
    "INVALID_INPUT",
    "입력 형식을 확인하세요. 단축어의 첫 텍스트에 Cutz Manager에서 복사한 모듈 ID만 넣어 주세요."
  )
  const state = currentState(p)
  const ref = state.modules[id]?.current
  if (!ref) return p.ui.show("Cutz", `Cutz Manager에서 ‘${id}’ 단축어의 추가를 확인하고 모듈을 먼저 설치하세요.`)
  const info = metadata(p, ref, id)
  const title = info.name
  let input: Dictionary = {}
  if (info.launch === "battery-notification") {
    const level = Device.batteryLevel()
    ensure(Number.isFinite(level) && level >= 0 && level <= 1, "RUN_FAILED", "배터리 잔량을 확인할 수 없습니다.")
    input = { batteryPercent: Math.round(level * 100) }
  } else if (info.input === "text") {
    const text = await p.ui.multiline(title)
    if (!text?.trim()) return
    input = { text }
  } else if (info.input === "dictionary") {
    const values = await form(p, title, info.inputFields)
    if (!values) return
    input = values
  } else if (!(await p.ui.confirm(title, info.description, "실행"))) return
  const result = await runModule({ kind: "run", source: "dictionary", id, input }, p, state.generation)
  if (!result.ok) return p.ui.show(title, result.error.message)
  const data = result.data
  if (info.launch === "copy-text") {
    ensure(typeof data.text === "string", "RUN_FAILED")
    if (await p.ui.confirm(title, data.text, "복사")) Pasteboard.copyString(data.text)
  } else if (info.launch === "battery-notification") {
    ensure(typeof data.notify === "boolean", "RUN_FAILED")
    if (!data.notify)
      return p.ui.show(title, `현재 배터리 잔량은 ${input.batteryPercent}%입니다. 알림 기준보다 낮습니다.`)
    ensure(typeof data.message === "string", "RUN_FAILED")
    const alert = new Notification()
    alert.title = title
    alert.body = data.message
    await alert.schedule()
  } else {
    const message =
      typeof data.text === "string"
        ? data.text
        : typeof data.message === "string"
          ? data.message
          : JSON.stringify(data, null, 2)
    await p.ui.show(title, message)
  }
}
