import type { ManagerMain } from "../contracts/manager.ts"
import { messages } from "../packages/errors.ts"
import { record } from "../sdk/validation.ts"
import { show } from "../sdk/ui/dialogs.ts"
import { actions, done } from "./ui/actions.ts"
import { basic } from "./ui/basic.ts"

export const main: ManagerMain = async (admin) => {
  while (true) {
    const command = await basic(actions(admin))
    if (!command?.run) return done
    try {
      const exit = await command.run()
      if (exit) return exit
    } catch (e) {
      const code = record(e) || e instanceof Error ? (e as { code?: string }).code : undefined
      await show(
        "작업을 완료하지 못했습니다",
        code && Object.prototype.hasOwnProperty.call(messages, code)
          ? messages[code as keyof typeof messages]
          : messages.VERIFY_FAILED,
      )
      if (code === "BUSY") return done
    }
  }
}
