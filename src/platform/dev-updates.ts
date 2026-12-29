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
      "User-Agent": "Cutz-Core",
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

function selectRegistry(p: Platform, envelope: unknown) {
  ensure(record(envelope))
  let data = envelope
  // 목록 선택 후에도 공통 inspect에서 서명, 설치 경로와 단축어 일치를 다시 검사한다.
  if (record(envelope.compatible)) {
    const bytes = p.source.baseRegistry?.("v0.0.1")
    ensure(bytes && digest(bytes) === p.moduleBase)
    const base = parse(p, bytes)
    ensure(record(base) && Array.isArray(base.shortcuts))
    const match = envelope.compatible[digest(p.encode(JSON.stringify(base.shortcuts)))]
    if (record(match)) data = match
  }
  ensure(typeof data.registry === "string" && typeof data.signature === "string")
  ensure(/^[A-Za-z0-9+/]{86}==$/.test(data.signature))
  const signature = Data.fromBase64String(data.signature)
  ensure(signature)
  return { registry: p.encode(data.registry), signature: new Uint8Array(signature.getBytes()) }
}

export function devUpdates(p: Platform, bundled?: string): NonNullable<ReleaseSource["devUpdates"]> {
  return {
    bundledRegistry: bundled ? () => {
      const data = Data.fromBase64String(bundled)
      ensure(data)
      return selectRegistry(p, parse(p, new Uint8Array(data.getBytes())))
    } : undefined,
    async readRegistry() {
      return selectRegistry(p, parse(p, await read("registry.json")))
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
