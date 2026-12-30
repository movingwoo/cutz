import { isCancelled } from "../../sdk/ui/cancellation.ts"
import type { InteractiveContext, InteractiveExit } from "../../contracts/module.ts"
import { show } from "../../sdk/ui/dialogs.ts"
import { pickImageFiles } from "../../sdk/ui/photos.ts"
import { openImagePage, transferImage } from "../../sdk/ui/image-page.ts"
import { dictionary, exact } from "../../sdk/validation.ts"
import { editor } from "./editor.ts"
import { maxPhotos, maxSide, type Plan } from "./playback.ts"

const title = "Cutz GIF 만들기"
const cancelled = { kind: "cancelled" } as const
type Page = Awaited<ReturnType<typeof openImagePage>>

const screen = { openImagePage, show, pickFiles: pickImageFiles }

async function edit(ctx: InteractiveContext<Plan>, page: Page, photos: (() => string)[]) {
  for (let i = 0; i < photos.length; i++) {
    if (await page.next() !== (i ? "next" : "ready")) return cancelled
    try {
      const result = await transferImage(photos[i](), (part, last) => page.call("load", part, last))
      if (result !== true) return cancelled
    } catch {
      await page.call("stop", (i + 1) + "번째 사진을 읽지 못했습니다.")
      return cancelled
    }
  }

  const input = await page.next()
  if (input === "files" && !photos.length) return "files"
  if (!dictionary(input) || !exact(input, ["count", "mode", "seconds"])) return cancelled
  const result = await ctx.execute(input, { kind: "submit", sequence: 1 })
  if (!result.ok) {
    await page.call("stop", result.error.message)
    return { kind: "failed", error: result.error } as const
  }
  if (await page.call("encode", result.data) !== true) return cancelled

  // 긴 왕복 GIF도 한 번의 화면 응답에 담지 않는다. 끝까지 받기 전에 닫으면 내보내지 않는다.
  // 파일 자체는 편집기에 둔다. 압축을 마친 뒤 별도 호출로 시스템 공유 시트를 연다.
  if (await page.next() !== "encoded" || await page.call("share") !== true) return cancelled
  return await page.next() === "shared" ? { kind: "done" } as const : cancelled
}

export async function interactive(ctx: InteractiveContext<Plan>, ui = screen): Promise<InteractiveExit> {
  let photos: (() => string)[] = []
  for (;;) {
    let output: InteractiveExit | "files"
    try {
      const page = await ui.openImagePage(editor(photos.length))
      try {
        output = await edit(ctx, page, photos)
      } finally {
        await page.close()
      }
    } catch {
      await ui.show(title, "편집 화면을 열지 못했습니다. 기존 GIF 만들기 단축어를 이용하세요. 저장한 파일은 없습니다.")
      return cancelled
    }
    if (output !== "files") return output
    // 시스템 파일 선택기는 편집 창을 닫은 뒤에만 연다.
    try {
      photos = await ui.pickFiles(maxSide)
      if (!photos.length) return cancelled
      if (photos.length < 2 || photos.length > maxPhotos) {
        await ui.show(title, `사진을 2~${maxPhotos}장 선택하세요.`)
        return cancelled
      }
    } catch (error) {
      if (!isCancelled(error))
        await ui.show(title, "사진을 열지 못했습니다.")
      return cancelled
    }
  }
}
