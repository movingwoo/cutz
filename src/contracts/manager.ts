import type { Platform, State } from "./package.ts"
import type { LogEntry } from "./request.ts"

export type ManagerExit = { kind: "done" } | { kind: "interactive" | "settings"; id: string }
export interface Admin {
  platform: Platform
  session: State
  // 동기 변경에만 사용한다. 승인과 다운로드는 잠금을 풀고 진행한다.
  change<T>(work: () => T): T
  recover(): Promise<boolean>
  history(): LogEntry[]
  clearHistory(): void
}
export type ManagerMain = (admin: Admin) => Promise<ManagerExit>
