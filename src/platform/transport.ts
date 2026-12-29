import type { Channel, Signed, Target } from "../contracts/package.ts"
import { ensure } from "../packages/errors.ts"
import { isHash, pathFor } from "../packages/format.ts"
import { record } from "../sdk/validation.ts"
import { digest } from "../packages/crypto.ts"

declare const Request: new (url: string) => {
  timeoutInterval: number
  headers: Record<string, string>
  onRedirect: () => null
  response: { statusCode: number }
  load(): Promise<Data>
}
export async function download(url: string, accept = "application/json", timeout = 20) {
  const request = new Request(url)
  request.timeoutInterval = timeout
  request.onRedirect = () => null
  request.headers = { "User-Agent": "Cutz", Accept: accept, "Cache-Control": "no-cache" }
  const data = await request.load()
  ensure(request.response.statusCode === 200 && data)
  return data
}
export type Source = { channel: Channel; repository: string }
export function documents() {
  try {
    return FileManager.iCloud()
  } catch {
    return FileManager.local()
  }
}
export function localFolder() {
  const fm = documents()
  return { fm, base: fm.joinPath(fm.documentsDirectory(), "CutzPackages/dev") }
}
export function localFile(path: string) {
  if (typeof FileManager === "undefined") return false
  const { fm, base } = localFolder()
  return fm.fileExists(fm.joinPath(base, path))
}
export const api = (p: Source) => "https://api.github.com/repos/" + p.repository
export async function githubCommit(p: Source, timeout = 20) {
  const tip = await download(api(p) + "/commits/main", "application/json", timeout)
  const commit: unknown = JSON.parse(tip.toRawString("UTF-8") ?? "null")
  ensure(record(commit) && typeof commit.sha === "string" && /^[a-f0-9]{40}$/.test(commit.sha))
  return commit.sha
}
export async function read(p: Source, path: string, commit?: string, timeout = 20) {
  if (p.channel === "dev" && !p.repository) {
    const { fm, base } = localFolder()
    const file = fm.joinPath(base, path)
    if (!fm.isFileDownloaded(file)) await fm.downloadFileFromiCloud(file)
    const data = fm.read(file)
    ensure(data)
    return new Uint8Array(data.getBytes())
  }
  // Contents API에서 문자 변환이 일어나면 바이너리 서명이 달라진다.
  const base = "https://raw.githubusercontent.com/" + p.repository + "/" + (commit ?? "main")
  const url = base + "/published/" + p.channel + "/" + path
  const data = await download(url, "application/octet-stream", timeout)
  return new Uint8Array(data.getBytes())
}
export async function fetchSigned(p: Source, t: Target, commit?: string, timeout = 20): Promise<Signed> {
  const path = pathFor(t) + "descriptor."
  const [bytes, signature] = await Promise.all([
    read(p, path + "json", commit, timeout),
    read(p, path + "sig", commit, timeout),
  ])
  return { bytes, signature }
}
export async function fetchCode(p: Source, hash: string) {
  ensure(isHash(hash))
  const path = "assets/" + hash + ".js"
  // 개발용 동기화 폴더는 승인한 해시의 파일만 제공할 수 있다.
  if (p.channel === "dev" && p.repository && localFile(path)) {
    try {
      const data = await read({ channel: "dev", repository: "" }, path)
      if (digest(data) === hash) return data
    } catch {
      // 내려받지 못한 iCloud 파일은 같은 해시로 GitHub에 요청한다.
    }
  }
  return read(p, path)
}
