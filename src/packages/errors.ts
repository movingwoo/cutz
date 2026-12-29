import type { ErrorCode, RunResult } from "../contracts/request.ts"

export const messages: Record<ErrorCode, string> = {
  INVALID_INPUT: "입력값을 확인하세요.",
  PERMISSION_DENIED: "승인한 권한과 기기 설정을 확인하세요.",
  VERIFY_FAILED: "설치 파일 또는 상태를 확인할 수 없습니다. Cutz에서 복구하세요.",
  INCOMPATIBLE: "호환되는 버전이 필요합니다.",
  NOT_INSTALLED: "Cutz에서 해당 자동화를 설치하세요.",
  BUSY: "다른 작업이 진행 중이거나 설치 상태가 변경되었습니다. 다시 열어 확인하세요.",
  RUN_FAILED: "자동화 실행 중 오류가 발생했습니다.",
}

export class CutzError extends Error {
  readonly code: ErrorCode
  constructor(code: ErrorCode, message = messages[code], options?: ErrorOptions) {
    super(message, options)
    this.code = code
    this.name = "CutzError"
  }
}

// 기기 예외의 원문에는 절대 경로나 입력이 들어갈 수 있다. 화면에는 작업과 예외 종류만 표시한다.
export function stepError(step: string, error: unknown) {
  const known = error instanceof CutzError ? error : undefined
  const code = known?.code ?? "VERIFY_FAILED"
  let detail = known?.message
  if (detail === messages.VERIFY_FAILED) detail = undefined
  if (!known && error instanceof Error && /^(Type|Syntax|Range|Reference)?Error$/.test(error.name)) {
    detail = error.name
    if ("line" in error && Number.isSafeInteger(error.line)) {
      detail += ` · ${error.line}행`
      if ("column" in error && Number.isSafeInteger(error.column)) detail += ` ${error.column}열`
    }
  }
  return new CutzError(code, `${step} 실패${detail ? "\n" + detail : ""}`, { cause: error })
}

export function ensure(
  condition: unknown,
  code: ErrorCode = "VERIFY_FAILED",
  message?: string,
): asserts condition {
  if (!condition) throw new CutzError(code, message)
}

export function failure(code: ErrorCode, id?: string, message = messages[code]): RunResult {
  return { ok: false, ...(id ? { id } : {}), error: { code, message } }
}

export function describe(error: unknown): string {
  // 시작 코드와 Manager는 서로 다른 번들이어서 오류 클래스도 서로 다르다.
  if (error instanceof CutzError) return error.message
  if (
    error &&
    typeof error === "object" &&
    "name" in error &&
    error.name === "CutzError" &&
    "message" in error &&
    typeof error.message === "string"
  )
    return error.message
  return messages.VERIFY_FAILED
}
