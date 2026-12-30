import type { InteractiveContext, InteractiveExit } from "../../contracts/module.ts"
import { show } from "../../sdk/ui/dialogs.ts"
import { openImagePage } from "../../sdk/ui/image-page.ts"
import { dictionary, exact } from "../../sdk/validation.ts"
import { editor } from "./editor.ts"
import { maxPhotos, maxSide, type Plan } from "./playback.ts"

const title = "Cutz GIF 만들기"
const cancelled = { kind: "cancelled" } as const
type Page = Awaited<ReturnType<typeof openImagePage>>

// 파일 앱에서 사용자가 고른 경로만 열고, 축소한 한 장씩 화면으로 넘긴다.
declare const Image: { fromFile(path: string): { size: { width: number; height: number } } | null }
declare class Size { constructor(width: number, height: number) }
declare class Rect { constructor(x: number, y: number, width: number, height: number) }
declare class DrawContext {
  size: Size
  opaque: boolean
  respectScreenScale: boolean
  drawImageInRect(image: unknown, rect: Rect): void
  getImage(): unknown
}

function pickFiles() {
  const picker = DocumentPicker as typeof DocumentPicker & { open(types: string[]): Promise<string[]> }
  return picker.open(["public.image"])
}

function readPhoto(path: string) {
  const image = Image.fromFile(path)
  if (!image) throw Error("사진 읽기 실패")
  const { width, height } = image.size
  const ratio = Math.min(1, maxSide / Math.max(width, height))
  const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio))
  const canvas = new DrawContext()
  canvas.opaque = canvas.respectScreenScale = false
  canvas.size = new Size(w, h)
  canvas.drawImageInRect(image, new Rect(0, 0, w, h))
  const encoder = Data as typeof Data & { fromPNG(image: unknown): { toBase64String(): string } }
  return encoder.fromPNG(canvas.getImage()).toBase64String()
}

const screen = { openImagePage, show, pickFiles, readPhoto }

async function edit(ctx: InteractiveContext<Plan>, ui: typeof screen, page: Page, paths: string[]) {
  for (let i = 0; i < paths.length; i++) {
    if (await page.next() !== (i ? "next" : "ready")) return cancelled
    try {
      if (await page.call("load", ui.readPhoto(paths[i])) !== true) return cancelled
    } catch {
      await page.call("stop", (i + 1) + "번째 사진을 읽지 못했습니다.")
      return cancelled
    }
  }

  const input = await page.next()
  if (input === "files" && !paths.length) return "files"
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
  let paths: string[] = []
  for (;;) {
    let output: InteractiveExit | "files"
    try {
      const page = await ui.openImagePage(editor(paths.length))
      try {
        output = await edit(ctx, ui, page, paths)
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
      paths = await ui.pickFiles()
      if (!paths?.length) return cancelled
      if (paths.length < 2 || paths.length > maxPhotos) {
        await ui.show(title, `사진을 2~${maxPhotos}장 선택하세요.`)
        return cancelled
      }
    } catch (error) {
      if (!/cancel|취소/i.test(String(error)))
        await ui.show(title, "사진을 열지 못했습니다.")
      return cancelled
    }
  }
}
