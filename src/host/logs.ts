import type { Platform } from "../contracts/package.ts"
import type { LogEntry } from "../contracts/request.ts"
import { locked, putJson, readJson } from "../packages/io.ts"
import { isId, version } from "../packages/format.ts"
import { record } from "../sdk/validation.ts"

const logPath = "logs/runs.json"
function entries(p: Platform): LogEntry[] {
  const items = readJson(p, logPath)
  if (!Array.isArray(items)) return []
  return items
    .filter(
      (e) =>
        record(e) &&
        isId(e.id) &&
        typeof e.ok === "boolean" &&
        typeof e.time === "string" &&
        (e.version === undefined || version(e.version)),
    )
    .slice(-50)
}
export function recordRun(p: Platform, entry: LogEntry) {
  try {
    locked(p, () => putJson(p, logPath, [...entries(p).slice(-49), entry]), "logs/")
  } catch {
    // 로그 저장 실패가 실행 결과를 덮어쓰거나 재실행을 유발하지 않도록 한다.
  }
}
export function history(p: Platform) {
  return locked(p, () => entries(p).reverse(), "logs/")
}
export function clearHistory(p: Platform) {
  locked(p, () => p.storage.remove(logPath), "logs/")
}
