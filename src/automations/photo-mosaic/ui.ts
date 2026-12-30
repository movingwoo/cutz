import type { InteractiveContext, InteractiveExit } from "../../contracts/module.ts"
import { show } from "../../sdk/ui/dialogs.ts"
import { openImagePage, pickPhoto, savePhoto } from "../../sdk/ui/image-page.ts"
import { dictionary } from "../../sdk/validation.ts"
import { editor } from "./editor.ts"
import type { Plan } from "./index.ts"

const title = "Cutz 모자이크 도구"
const screen = { pickPhoto, openImagePage, savePhoto, show }
const cancelled = { kind: "cancelled" } as const
const unavailable = "편집 화면을 열지 못했습니다. 사진을 저장하지 않았습니다."
type Page = Awaited<ReturnType<typeof openImagePage>>

async function transfer(page: Page, data: string) {
  // 한 번에 커다란 스크립트를 평가하지 않도록 사진을 나눠 보낸다. 닫힌 창에는 더 보내지 않는다.
  const step = 512 * 1024
  for (let i = 0; i < data.length; i += step) {
    const received = await page.call("load", data.slice(i, i + step), i + step >= data.length)
    if (received === null) return false
    if (received !== true) throw Error("사진 전달 실패")
  }
  return true
}

export async function interactive(ctx: InteractiveContext<Plan>, ui = screen): Promise<InteractiveExit> {
  let photo: string | null
  try {
    photo = await ui.pickPhoto()
  } catch (error) {
    if (!/cancel|취소/i.test(String(error)))
      await ui.show(title, "사진을 가져오지 못했습니다. Scriptable의 사진 접근 권한을 확인하세요.")
    return cancelled
  }
  if (!photo) return cancelled

  let page: Page | undefined
  let problem = "사진을 편집 화면으로 전달하지 못했습니다."
  try {
    page = await ui.openImagePage(editor)
    // present 호출만으로는 첫 화면이 준비되지 않는다. 창을 붙이는 동안 JS를 평가하지 않는다.
    // 먼저 화면을 표시해 사진 전달은 동기 응답만 받는다. 이미지 디코딩은 표시된 화면에서 끝낸다.
    if (await page.next() !== "ready") return cancelled
    if (!await transfer(page, photo)) return cancelled
    photo = null
    // 저장을 누르기 전까지 편집은 화면 안에서 끝낸다. 실행기에는 좌표만 보낸다.
    const input = await page.next()
    if (!dictionary(input)) return cancelled
    problem = "편집 중 오류가 발생했습니다."
    const result = await ctx.execute(input, { kind: "submit", sequence: 1 })
    if (!result.ok) {
      await page.call("finish", result.error.message)
      return { kind: "failed", error: result.error }
    }
    const png = await page.call("encode", result.data)
    if (png === null) return cancelled
    if (typeof png !== "string" || !png.startsWith("iVBORw0KGgo")) {
      await page.call("finish", "원본 크기로 처리하지 못했습니다. 더 작은 사진으로 시도하세요.")
      return cancelled
    }
    try {
      await ui.savePhoto(png)
    } catch {
      await page.call("finish", "사진을 저장하지 못했습니다. Scriptable의 사진 추가 권한을 확인하세요.")
      return cancelled
    }
    // 저장 요청 후 창을 닫거나 응답을 받지 못해도 다시 저장하지 않는다.
    await page.call("finish", "").catch(() => {})
    return { kind: "done" }
  } catch {
    if (page && await page.call("finish", problem).catch(() => false)) return cancelled
  } finally {
    await page?.close().catch(() => {})
  }
  await ui.show(title, page ? problem + " 사진을 저장하지 않았습니다." : unavailable)
  return cancelled
}
