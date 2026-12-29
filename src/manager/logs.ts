import type { LogEntry, Platform } from "../core/contracts.ts"
import { locked, putJson, readJson } from "../core/io.ts"
import { isId, record, version } from "../core/validation.ts"

const logPath = "logs/runs.json"

function entries(p: Platform): LogEntry[] {
  const items = readJson(p, logPath)
  if (!Array.isArray(items)) return []
  return items
    .filter(
      (item) =>
        record(item) &&
        isId(item.id) &&
        typeof item.ok === "boolean" &&
        typeof item.time === "string" &&
        (item.version === undefined || version(item.version))
    )
    .slice(-50)
}

export function recordRun(p: Platform, entry: LogEntry) {
  try {
    locked(p, () => putJson(p, logPath, [...entries(p).slice(-49), entry]))
  } catch {
    // 로그 저장 실패가 실행 결과를 덮어쓰거나 재실행을 유발하지 않도록 한다.
  }
}

export function history(p: Platform) {
  return locked(p, () => entries(p).reverse())
}

export function clearHistory(p: Platform) {
  locked(p, () => p.storage.remove(logPath))
}
