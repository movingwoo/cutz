import type { RunContext } from "../contracts/module.ts"

export function integerInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= min && value <= max
}

// 한 번의 선택에 실행 컨텍스트의 난수를 한 번만 소비한다.
export function randomIndex(context: Pick<RunContext, "random">, length: number) {
  if (!integerInRange(length, 1, Number.MAX_SAFE_INTEGER)) throw Error("선택할 항목이 없습니다.")
  return Math.floor(context.random() * length)
}
