import type { Platform, State, Target } from "../contracts/package.ts"
import { ensure } from "../packages/errors.ts"
import { pathFor } from "../packages/format.ts"
import { LOCK } from "../packages/io.ts"
import { current, deletion, snapshot, transaction } from "../packages/state.ts"

// 목록 표시에만 쓰는 읽기 전용 상태다. 복구나 변경은 잠금 안에서 다시 읽은 상태로 진행한다.
export function previewState(p: Platform, t: Target): State {
  const root = pathFor(t)
  ensure(!p.storage.read(root + LOCK) && !p.storage.read(root + deletion), "BUSY")
  // 기본 사본이 없거나 손상된 경우 실행과 같은 잠금·백업 검증 경로를 따른다.
  return snapshot(p, root + current) ?? transaction(p, t, tx => tx.state)
}
