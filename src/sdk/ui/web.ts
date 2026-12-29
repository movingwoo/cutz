// 최초 로딩과 응답 연결만 제한한다. 메뉴 탐색과 사용자 입력은 시간 제한이 없다.
export async function duringStartup<T>(load: () => Promise<T>): Promise<T> {
  if (typeof Timer === "undefined") return load()
  let timer: Timer | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = Timer.schedule(5000, false, () => reject(new Error("화면 준비 시간 초과")))
  })
  try {
    return await Promise.race([load(), timeout])
  } finally {
    timer?.invalidate()
  }
}

export function localPage(view: WebView, actions: string[], select: (index: number) => void) {
  const token = "cutz-action://local/" + UUID.string().toLowerCase() + "/"
  let used = false
  const urls = actions.map((_, i) => token + i)
  view.shouldAllowRequest = ({ url }) => {
    const index = urls.indexOf(url)
    if (!used && index >= 0) {
      used = true
      select(index)
    }
    return url === "about:blank" || url.startsWith("data:image/")
  }
  return urls
}
export function payload(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c")
}
