import type { ManagerMain } from "../contracts/manager.ts"
import { messages } from "../packages/errors.ts"
import { record } from "../sdk/validation.ts"
import { show } from "../sdk/ui/dialogs.ts"
import { settingsMenu, done } from "./ui/actions.ts"
import { basic } from "./ui/basic.ts"
import { Library } from "./ui/library.ts"
import { browse } from "./ui/table.ts"

export const main: ManagerMain = async (admin) => {
  const home = {
    label: "Cutz Manager",
    children: [
      { label: "단축어", run: () => browse(admin, "단축어") },
      { label: "업데이트", run: () => browse(admin, "업데이트") },
      settingsMenu(admin, () => new Library(admin, "업데이트").inspect()),
    ],
  }
  while (true) {
    const command = await basic(home)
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
