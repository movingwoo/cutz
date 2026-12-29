import type { Platform, ReleaseSource } from "../core/contracts.ts"
import { digest } from "../core/crypto.ts"
import { CutzError, ensure } from "../core/errors.ts"
import { parse } from "../core/io.ts"
import { isHash, record } from "../core/validation.ts"

const raw = "https://raw.githubusercontent.com/movingwoo/cutz/refs/heads/main/install/updates/"
const api = "https://api.github.com/repos/movingwoo/cutz/contents/install/updates/"

declare const Request: new (url: string) => {
  timeoutInterval: number
  headers: Record<string, string>
  onRedirect: () => null
  response: { statusCode: number }
  load(): Promise<Data>
}

// URL은 기기에 고정한다. 목록에서 가져오는 경로 값은 검증된 SHA-256뿐이다.
async function read(path: string) {
  const errors: string[] = []
  const fresh = path === "registry.json" ? "?t=" + Date.now() : ""
  for (const [label, url] of [["원본", raw + path + fresh], ["API", api + path + "?ref=main"]]) {
    const request = new Request(url)
    request.timeoutInterval = 15
    request.onRedirect = () => null
    request.headers = {
      "User-Agent": "Cutz-Test",
      "Cache-Control": "no-cache",
      Accept: label === "API" ? "application/vnd.github.raw+json" : "*/*",
    }
    try {
      const body = await request.load()
      const status = Number(request.response.statusCode)
      if (status === 200) return new Uint8Array(body.getBytes())
      errors.push(label + " HTTP " + status)
    } catch {
      errors.push(label + " 연결 실패")
    }
  }
  const label = path === "registry.json" ? "업데이트 목록" : "실행 파일"
  throw new CutzError("VERIFY_FAILED", "GitHub " + label + " 다운로드 실패 · " + errors.join(" / "))
}

export function devUpdates(p: Platform): NonNullable<ReleaseSource["devUpdates"]> {
  return {
    async readRegistry() {
      const data = parse(p, await read("registry.json"))
      ensure(record(data) && typeof data.registry === "string" && typeof data.signature === "string")
      ensure(/^[A-Za-z0-9+/]{86}==$/.test(data.signature))
      const signature = Data.fromBase64String(data.signature)
      ensure(signature)
      return { registry: p.encode(data.registry), signature: new Uint8Array(signature.getBytes()) }
    },
    async readAsset(tag, item) {
      ensure(isHash(item.sha256))
      // 목록 확인 후에도 처음부터 포함된 모듈은 오프라인으로 설치할 수 있다.
      try {
        const bytes = await p.source.readAsset(tag, item.asset, item.sha256)
        if (bytes.length === item.bytes && digest(bytes) === item.sha256) return bytes
      } catch {
        // 기기에 원본이 없을 때만 서명된 목록의 해시로 요청한다.
      }
      return read(item.sha256 + ".js")
    },
  }
}
