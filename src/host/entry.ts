import type { Channel, Platform } from "../contracts/package.ts"
import { CutzError, failure, messages } from "../packages/errors.ts"
import { isId } from "../packages/format.ts"
import { record } from "../sdk/validation.ts"
import { device } from "../platform/device.ts"
import { show } from "../sdk/ui/dialogs.ts"
import { route } from "./route.ts"
import { openInteractive, runOnce } from "./execute.ts"
import { openManager } from "./manage.ts"

declare const __CHANNEL__: Channel, __PUBLIC_KEY__: string, __REPOSITORY__: string

export async function start(factory: () => Platform = () => device(__CHANNEL__, __PUBLIC_KEY__, __REPOSITORY__)) {
  try {
    const input = args.shortcutParameter
    let output
    try {
      const request = route(input, args.queryParameters)
      const p = factory()
      if (request.op === "manage") await openManager(p)
      else if (request.op === "interactive") await openInteractive(p, request.id)
      else output = await runOnce(p, request.id, request.input)
    } catch (e) {
      const code =
        e instanceof CutzError && Object.prototype.hasOwnProperty.call(messages, e.code) ? e.code : "VERIFY_FAILED"
      if (input != null) output = failure(code, record(input) && isId(input.id) ? input.id : undefined)
      else if (code !== "INVALID_INPUT") await show("Cutz", messages[code])
    }
    // 출력 실패는 두 번째 출력 또는 같은 요청의 재실행으로 이어지지 않는다.
    if (output) Script.setShortcutOutput(output)
  } finally {
    Script.complete()
  }
}
