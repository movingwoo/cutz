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

// body와 style, script는 고정된 소스다. 실행 중 받은 값은 payload로 인코딩해 넣는다.
export function localHTML(page: { style: string; body: string; script: string }, images = true) {
  return `<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; ${images ? "img-src data:; " : ""}style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>${page.style}</style></head><body>${page.body}
<script>${page.script}</script></body></html>`
}
