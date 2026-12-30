export type Input = { count: number; mode: "forward" | "reverse" | "pingpong"; seconds: number }
export type Plan = { order: number[]; seconds: number }
export const maxSide = 480
export const maxPhotos = 60

// 미리보기와 사전 호출은 같은 순서를 쓴다. 단축어의 목록 번호는 1부터 시작한다.
export function order(count: number, mode: Input["mode"]) {
  const photos = Array.from({ length: count }, (_, i) => i + 1)
  if (mode === "reverse") return photos.reverse()
  if (mode === "pingpong") return photos.concat(photos.slice(1, -1).reverse())
  return photos
}
