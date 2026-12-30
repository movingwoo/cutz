import type { Platform, State, Target } from "../contracts/package.ts"
import { ensure } from "../packages/errors.ts"
import { pathFor } from "../packages/format.ts"
import { LOCK, readJson } from "../packages/io.ts"
import { current, backup, deletion, validate as validateState } from "../packages/state.ts"

// 목록 표시에만 쓰는 읽기 전용 상태다. 복구나 변경은 잠금 안에서 다시 읽은 상태로 진행한다.
export function previewState(p: Platform, t: Target): State {
  const root = pathFor(t)
  ensure(!p.storage.read(root + LOCK) && !p.storage.read(root + deletion), "BUSY")
  const value = readJson(p, root + current)
  if (value === undefined) {
    ensure(!p.storage.read(root + backup) && !p.storage.list(root + "installs").length)
    return { generation: 0 }
  }
  validateState(value)
  return value
}
