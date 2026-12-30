import type { Action } from "../contracts/module.ts"

// 화면에서 사용자가 제출할 때만 호출한다. 실행 여부와 순번 검증은 Core가 결정한다.
export function executionAction(sequence: number): Action {
  if (!Number.isSafeInteger(sequence) || sequence < 1) throw Error("실행 순번 오류")
  return sequence === 1 ? { kind: "submit", sequence: 1 } : { kind: "retry", sequence }
}
