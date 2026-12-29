import { digest } from "../core/crypto.ts"
import { verifier } from "./signature.ts"

// Apple 단축어 안에서 실행한다. 개발 설치본에만 쓰는 공개 키다.
export const testInstallerKey = "+TPcc1N8I5lsO4JXkQ6Kt6Qt3HsZlGDdbQ9phkJPV88="
const name = "Cutz Test.js"
const catalog = "https://raw.githubusercontent.com/movingwoo/cutz/main/install/manager.json"
const blobs = "https://api.github.com/repos/movingwoo/cutz/git/blobs/"

declare const Request: new (url: string) => {
  timeoutInterval: number
  headers: Record<string, string>
  onRedirect: () => null
  response: { statusCode: number }
  load(): Promise<Data>
}

export function installerMessage(blob: string, bytes: number, sha256: string) {
  return JSON.stringify([name, blob, bytes, sha256])
}

async function get(url: string, raw = false) {
  const request = new Request(url)
  request.timeoutInterval = 20
  request.onRedirect = () => null
  if (raw) request.headers = { Accept: "application/vnd.github.raw+json" }
  const result = await request.load()
  if (request.response.statusCode !== 200) throw Error("GitHub에서 Cutz Test를 받지 못했습니다.")
  return result
}

function folder() {
  try {
    const fm = FileManager.iCloud()
    return { fm, dir: fm.documentsDirectory() }
  } catch {
    const fm = FileManager.local()
    return { fm, dir: fm.documentsDirectory() }
  }
}

// Scriptable이 추가하는 세 줄의 아이콘 주석을 제외하고 두 이전 배포본만 식별한다.
function previousBuild(file: Data | null) {
  const text = file?.toRawString("UTF-8")
  if (!text) return false
  const source = text.replace(/^\/\/ Variables used by Scriptable\.\r?\n\/\/[^\n]*\n\/\/[^\n]*\n/, "").trim()
  const previous: Record<number, string> = {
    646801: "091a3c3f712511be0b126898ed01d25ca12fb891911e343cf13adb7ab65778ad",
    647742: "f71026eaa5c793c4a1b3408a4c26d95c816d18e95a3a1fadc73e86d72cad6b8e",
  }
  const hash = previous[source.length]
  return !!hash && digest(new Uint8Array(Data.fromString(source).getBytes())) === hash
}

export async function install() {
  const { fm, dir } = folder()
  const path = fm.joinPath(dir, name)
  const existing = fm.fileExists(path)
  let original: Data | null = null
  if (existing) {
    if (!fm.isFileDownloaded(path)) await fm.downloadFileFromiCloud(path)
    original = fm.read(path)
    if (!original || !previousBuild(original)) return
    const prompt = new Alert()
    prompt.title = "Cutz Test 업데이트"
    prompt.message = "이전 테스트판을 백업하고 새 설치본을 받을까요? Manager와 모듈 설치를 다시 승인해야 합니다."
    prompt.addAction("백업 후 설치")
    prompt.addCancelAction("기존 버전 열기")
    if (await prompt.presentAlert() !== 0) return
  }

  const manifest = JSON.parse((await get(catalog)).toRawString("UTF-8") ?? "null")
  const { blob, bytes, sha256, signature } = manifest ?? {}
  const invalid = "Cutz Test 설치 파일을 확인할 수 없습니다."
  if (
    typeof blob !== "string" || !/^[0-9a-f]{40}$/.test(blob) ||
    !Number.isSafeInteger(bytes) || bytes < 1 || typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256) ||
    typeof signature !== "string" || !/^[A-Za-z0-9+/]{86}==$/.test(signature)
  ) throw Error(invalid)
  const pub = Data.fromBase64String(testInstallerKey)
  const sig = Data.fromBase64String(signature)
  const msg = Data.fromString(installerMessage(blob, bytes, sha256))
  if (!pub || !sig || !verifier(new Uint8Array(pub.getBytes()))(new Uint8Array(msg.getBytes()), new Uint8Array(sig.getBytes())))
    throw Error(invalid)

  const file = await get(blobs + blob, true)
  function check(data: Data | null) {
    if (!data) throw Error(invalid)
    const buffer = new Uint8Array(data.getBytes())
    if (buffer.length !== bytes || digest(buffer) !== sha256) throw Error(invalid)
  }
  check(file)
  const id = UUID.string()
  const temp = fm.joinPath(dir, "Cutz-" + id + ".part")
  const backup = fm.joinPath(dir, "Cutz Test-" + id + ".js.backup")
  try {
    fm.write(temp, file)
    check(fm.read(temp))
    // 네트워크 요청 중에 사용자가 편집한 파일이나 다른 실행이 설치한 파일을 교체하지 않는다.
    if (original) {
      if (fm.read(path)?.toRawString("UTF-8") !== original.toRawString("UTF-8")) throw Error("Cutz Test가 변경되었습니다.")
      fm.move(path, backup)
    } else if (fm.fileExists(path)) return
    try {
      fm.move(temp, path)
    } catch (error) {
      if (original && !fm.fileExists(path)) fm.move(backup, path)
      throw error
    }
  } finally {
    if (fm.fileExists(temp)) fm.remove(temp)
  }
}
