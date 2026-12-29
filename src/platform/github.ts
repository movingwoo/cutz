import type { ModuleSource, ReleaseSource } from "../core/contracts.ts"
import { CutzError, ensure } from "../core/errors.ts"
import { isId, record, validAsset, validShortcutAsset, validTag } from "../core/validation.ts"

declare const Request: new (url: string) => {
  timeoutInterval: number
  headers: Record<string, string>
  response: { statusCode: number }
  load(): Promise<Data>
}

async function download(url: string, accept?: string) {
  try {
    const request = new Request(url)
    request.timeoutInterval = 20
    if (accept) request.headers = { Accept: accept }
    const body = await request.load()
    ensure(request.response.statusCode === 200)
    return body
  } catch {
    throw new CutzError("VERIFY_FAILED", "배포 파일을 받을 수 없습니다. 네트워크와 GitHub 저장소를 확인하세요.")
  }
}

function moduleSource(origin: string): ModuleSource {
  const api = origin.replace("https://github.com/", "https://api.github.com/repos/")
  const raw = async (path: string) =>
    new Uint8Array((await download(api + path, "application/vnd.github.raw+json")).getBytes())
  return {
    async list() {
      const response = await download(api + "/contents/published/modules", "application/vnd.github+json")
      const list: unknown = JSON.parse(response.toRawString("UTF-8") ?? "null")
      ensure(Array.isArray(list) && list.length < 1000, "VERIFY_FAILED", "모듈 디렉터리를 확인하세요.")
      const blobs = new Map<string, string>()
      for (const entry of list) {
        ensure(record(entry) && entry.type === "file" && typeof entry.name === "string")
        if (entry.name === ".gitkeep") continue
        ensure(typeof entry.sha === "string" && /^[a-f0-9]{40}$/.test(entry.sha))
        ensure(!blobs.has(entry.name))
        blobs.set(entry.name, entry.sha)
      }
      // 같은 디렉터리 응답에 들어 있던 객체 번호로 고정한다. 응답의 URL을 실행하지 않는다.
      const entries = []
      for (const [name, json] of blobs) {
        if (!name.endsWith(".json")) continue
        const id = name.slice(0, -5)
        const sig = blobs.get(id + ".sig")
        ensure(isId(id) && sig)
        entries.push({
          id,
          key: json + "." + sig,
          async read() {
            const [registry, signature] = await Promise.all([raw("/git/blobs/" + json), raw("/git/blobs/" + sig)])
            return { registry, signature }
          },
        })
      }
      ensure(entries.length * 2 === blobs.size)
      return entries
    },
    async readAsset(asset) {
      ensure(validAsset(asset))
      return raw("/contents/published/assets/" + asset)
    },
  }
}

export function github(origin: string): ReleaseSource {
  async function read(path: string) {
    return new Uint8Array((await download(origin + "/releases/" + path)).getBytes())
  }
  return {
    modules: moduleSource(origin),
    async readRegistry() {
      const [registry, signature] = await Promise.all(
        ["json", "sig"].map((ext) => read("latest/download/registry." + ext))
      )
      return { registry, signature }
    },
    readAsset(tag, asset) {
      ensure(validTag(tag) && (validAsset(asset) || validShortcutAsset(asset)))
      return read(`download/${tag}/${asset}`)
    },
  }
}
