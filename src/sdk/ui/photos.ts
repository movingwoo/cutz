declare const Image: {
  fromData(data: Data): unknown
  fromFile(path: string): { size: { width: number; height: number } } | null
}
declare const Photos: { fromLibrary(): Promise<unknown>; save(image: unknown): void }

export async function pickPhoto(): Promise<string | null> {
  const image = await Photos.fromLibrary()
  if (!image) return null
  return encodePNG(image)
}

function encodePNG(image: unknown) {
  const encoder = Data as typeof Data & { fromPNG(image: unknown): { toBase64String(): string } }
  return encoder.fromPNG(image).toBase64String()
}

export function isPNG(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("iVBORw0KGgo")
}

function pngData(base64: string) {
  if (!isPNG(base64)) throw Error("PNG 형식 오류")
  const data = Data.fromBase64String(base64)
  if (!data) throw Error("PNG 변환 실패")
  return data
}

export async function savePhoto(base64: string) {
  const image = Image.fromData(pngData(base64))
  if (!image) throw Error("사진 변환 실패")
  await Photos.save(image)
}

export async function exportPNG(base64: string, name: string) {
  const paths = await DocumentPicker.exportData(pngData(base64), name)
  return !!paths?.length
}

// 파일 앱에서 사용자가 고른 경로만 열고, 축소한 한 장씩 화면으로 넘긴다.
declare class Size { constructor(width: number, height: number) }
declare class Rect { constructor(x: number, y: number, width: number, height: number) }
declare class DrawContext {
  size: Size
  opaque: boolean
  respectScreenScale: boolean
  drawImageInRect(image: unknown, rect: Rect): void
  getImage(): unknown
}

export async function pickImageFiles(maxSide: number) {
  const picker = DocumentPicker as typeof DocumentPicker & { open(types: string[]): Promise<string[]> }
  const paths = await picker.open(["public.image"])
  // 사용자 선택 밖의 경로를 받지 않는다. 사진을 보낼 때까지 디코딩을 미룬다.
  return (paths ?? []).map(path => () => readPNG(path, maxSide))
}

function readPNG(path: string, maxSide: number) {
  const image = Image.fromFile(path)
  if (!image) throw Error("사진 읽기 실패")
  const { width, height } = image.size
  const ratio = Math.min(1, maxSide / Math.max(width, height))
  const w = Math.max(1, Math.round(width * ratio)), h = Math.max(1, Math.round(height * ratio))
  const canvas = new DrawContext()
  canvas.opaque = canvas.respectScreenScale = false
  canvas.size = new Size(w, h)
  canvas.drawImageInRect(image, new Rect(0, 0, w, h))
  return encodePNG(canvas.getImage())
}
