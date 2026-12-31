import { executionAction } from "../../sdk/action.ts"
import { isCancelled } from "../../sdk/ui/cancellation.ts"
import type { InteractiveContext, InteractiveExit } from "../../contracts/module.ts"
import { choose, confirm, show } from "../../sdk/ui/dialogs.ts"
import { isPNG, pickPhoto, savePhoto, exportPNG } from "../../sdk/ui/photos.ts"
import { openImagePage, transferImage } from "../../sdk/ui/image-page.ts"
import { dictionary, exact } from "../../sdk/validation.ts"
import { editor } from "./editor.ts"
import type { Plan } from "./overlap.ts"

const title = "Cutz 스크린샷 자동 병합"
const cancelled = { kind: "cancelled" } as const
const screen = { pickPhoto, openImagePage, savePhoto, exportPNG, choose, confirm, show }
type Page = Awaited<ReturnType<typeof openImagePage>>

// 여러 장 선택이 되지 않을 때만 쓰던 기능을 이제 첫 화면에서 사용자가 직접 연다. 사진 선택기를 띄우는 동안
// 편집 화면은 표시하지 않고, 한 장씩 처리해 원본 사진 배열을 만들지 않는다.
async function collectPhotos(page: Page, ui: typeof screen) {
  let count = 0
  while (count < 10) {
    let data: string | null
    try {
      data = await ui.pickPhoto()
    } catch (error) {
      if (!isCancelled(error))
        await ui.show(title, "사진을 가져오지 못했습니다. Scriptable의 사진 접근 권한을 확인하세요.")
      return false
    }
    if (!data) return false
    const result = await transferImage(data, (part, last) => page.call("add", "스크린샷 " + (count + 1), part, last))
    // 표시 전의 null은 이미지 디코딩 실패다.
    if (typeof result === "string") {
      if (!await ui.confirm(title, result, "다시 선택")) return false
      continue
    }
    if (result !== true) throw Error("사진 읽기 실패")
    count++
    if (count >= 2 && count < 10) {
      const choice = await ui.choose(title, count + "장 선택됨", ["선택 완료", "사진 추가"])
      if (choice === 0) break
      if (choice !== 1) return false
    }
  }
  if (await page.call("order") !== true) throw Error("사진 목록 표시 실패")
  return true
}

async function edit(
  ctx: InteractiveContext<Plan>, page: Page, native: boolean, ui: typeof screen,
): Promise<InteractiveExit | string> {
  let sequence = 0
  for (;;) {
    const message = await page.next()
    if (message === null || message === "encode-error") return cancelled
    if (message === "pick-photos" && !native && !sequence) return message
    if (sequence && isPNG(message)) return message
    if (!dictionary(message)) throw Error("화면 응답 오류")
    if (sequence && exact(message, ["photo"]) && isPNG(message.photo)) {
      // Photos.save는 저장 완료 여부를 돌려주지 않는다. 요청 후에는 화면 응답이 없어도 다시 저장하지 않는다.
      try {
        await ui.savePhoto(message.photo)
      } catch {
        if (await page.call("photoResult", false) !== true) return cancelled
        continue
      }
      await page.call("photoResult", true).catch(() => {})
      return { kind: "done" }
    }
    if (!exact(message, ["rows"])) throw Error("화면 응답 오류")
    sequence++
    const result = await ctx.execute(message, executionAction(sequence))
    if (!result.ok) {
      await page.call("stop", result.error.message)
      return { kind: "failed", error: result.error }
    }
    const preview = await page.call("preview", result.data)
    if (preview === null) return cancelled
    if (preview !== true) throw Error("미리보기 실패")
  }
}

export async function interactive(
  ctx: InteractiveContext<Plan>,
  ui = screen,
): Promise<InteractiveExit> {
  let native = false
  for (;;) {
    let output: InteractiveExit | string
    try {
      const page = await ui.openImagePage(editor)
      try {
        if (native && !await collectPhotos(page, ui)) return cancelled
        output = await edit(ctx, page, native, ui)
      } finally {
        await page.close()
      }
    } catch {
      await ui.show(title, "미리보기를 열지 못했습니다. 이미지를 저장하지 않았습니다.")
      return cancelled
    }
    if (output === "pick-photos") {
      native = true
      continue
    }
    if (typeof output !== "string") return output
    try {
      const saved = await ui.exportPNG(output, "Cutz-" + Date.now() + ".png")
      return saved ? { kind: "done" } : cancelled
    } catch (error) {
      if (!isCancelled(error)) await ui.show(title, "PNG 파일을 저장하지 못했습니다.")
      return cancelled
    }
  }
}
