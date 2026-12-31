import "./dialogs.ts"

// 입력칸 수가 정해진 호출만 위치별 응답을 추론한다. Core와 공유하는 실행 파일은 그대로 둔다.
declare module "./dialogs.ts" {
  function ask<const F extends readonly { label: string; value: string }[]>(
    title: string,
    fields: F,
    submit: string,
    message?: string,
  ): Promise<{ -readonly [K in keyof F]: string } | null>
}
