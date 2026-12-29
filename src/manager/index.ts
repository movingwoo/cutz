import type { ManagerMain } from "../contracts/manager.ts"
import { messages } from "../packages/errors.ts"
import { record } from "../sdk/validation.ts"
import { show } from "../sdk/ui/dialogs.ts"
import { actions, done } from "./ui/actions.ts"
import { basic } from "./ui/basic.ts"
import { web } from "./ui/web.ts"

export const main: ManagerMain = async (admin) => {
  let useWeb = admin.platform.channel === "release"
  while (true) {
    const tabs = actions(admin)
    let command
    if (useWeb) {
      try {
        command = await web(tabs)
      } catch {
        useWeb = false
        await show("Cutz Manager", "탭 화면을 준비할 수 없어 기본 메뉴를 엽니다.")
        continue
      }
    } else {
      command = await basic([...tabs, { label: "탭 화면" }])
      if (command?.label === "탭 화면") {
        useWeb = true
        continue
      }
    }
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
