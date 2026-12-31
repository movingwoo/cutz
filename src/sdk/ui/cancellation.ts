// 사진 보관함과 파일 선택기는 기기에 따라 취소를 예외로 전달한다.
export function isCancelled(error: unknown) {
  return (error instanceof Error && error.name === "AbortError") || /cancel|취소/i.test(String(error))
}
