import { digest } from "../core/crypto.ts"
import { verifier } from "./signature.ts"

// Apple 단축어 안에서 실행한다. 개발 설치본에만 쓰는 공개 키다.
export const testInstallerKey = "+TPcc1N8I5lsO4JXkQ6Kt6Qt3HsZlGDdbQ9phkJPV88="
export const coreName = "Cutz Core"
const name = coreName + ".js"
const raw = "https://raw.githubusercontent.com/movingwoo/cutz/refs/heads/main/install/"
const api = "https://api.github.com/repos/movingwoo/cutz/"

declare const Request: new (url: string) => {
  timeoutInterval: number
  headers: Record<string, string>
  onRedirect: () => null
  response: { statusCode: number }
  load(): Promise<Data>
}

export function installerMessage(revision: number, blob: string, bytes: number, sha256: string, bases: string[]) {
  return JSON.stringify([name, revision, blob, bytes, sha256, bases])
}

// 설치 파일 안에도 서명을 둔다. 오프라인에서도 직접 편집한 파일과 배포본을 구분한다.
export function coreMessage(revision: number, sha256: string) {
  return JSON.stringify([name, revision, sha256])
}

const bytes = (data: Data) => new Uint8Array(data.getBytes())
const hash = (text: string) => digest(bytes(Data.fromString(text)))
function signed(message: string, signature: string) {
  if (!/^[A-Za-z0-9+/]{86}==$/.test(signature)) return false
  const pub = Data.fromBase64String(testInstallerKey)
  const sig = Data.fromBase64String(signature)
  return !!pub && !!sig && verifier(bytes(pub))(bytes(Data.fromString(message)), bytes(sig))
}

// GitHub API의 익명 요청 한도와 별개로 원본을 먼저 받는다. 두 경로 모두 같은 서명과 해시를 검사한다.
async function get(label: string, path: string, fallback: string, timeout: number) {
  const errors: string[] = []
  for (const [host, url] of [["원본", raw + path], ["API", api + fallback]]) {
    const request = new Request(url)
    request.timeoutInterval = timeout
    request.onRedirect = () => null
    request.headers = {
      "User-Agent": "Cutz-Core",
      "Cache-Control": "no-cache",
      Accept: host === "API" ? "application/vnd.github.raw+json" : "*/*",
    }
    try {
      const data = await request.load()
      const status = Number(request.response.statusCode)
      if (status === 200) return data
      errors.push(host + " HTTP " + status)
    } catch {
      errors.push(host + " 연결 실패")
    }
  }
  throw Error(label + " 다운로드 실패 · " + errors.join(" / "))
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

// Scriptable이 추가하는 세 줄의 아이콘 주석을 제외하고 두 이전 배포본과 이후에 공개한 Cutz Test 원본만 식별한다.
function source(file: Data) {
  return file.toRawString("UTF-8")?.replace(/^\/\/ Variables used by Scriptable\.\r?\n\/\/[^\n]*\n\/\/[^\n]*\n/, "").trim()
}

function previousBuild(file: Data) {
  const text = source(file)
  if (!text) return false
  const previous: Record<number, string> = {
    646801: "091a3c3f712511be0b126898ed01d25ca12fb891911e343cf13adb7ab65778ad",
    647742: "f71026eaa5c793c4a1b3408a4c26d95c816d18e95a3a1fadc73e86d72cad6b8e",
    670007: "04a90bbddca49c36e686489fc08c12790ed4df5c99011a50b1700b9b6b1fd52a",
    670215: "92b1d813a9c5e0a59890b19d0e75eeb28e2d51cbeb03ae9629f84aec91a4fd0d",
    673181: "754925a33c3b7073bae310e5842e34a7cdc4dc7475ea082c7612d660be7bcbbf",
    681582: "5d11e0010c0a004c8b307cabd42f34edcc0ca76513e85a5220d24955e5a529c8",
    712259: "916273a3e68d0aa66ea9ff3a2d2a9284b74294f36233f19be1169b55ec4cbb44",
  }
  return !!previous[text.length] && hash(text) === previous[text.length]
}

function verifiedRevision(file: Data) {
  const text = source(file)
  const header = text?.match(/^\/\/ Cutz Core (\d+) ([A-Za-z0-9+/]{86}==)\r?\n/)
  if (!text || !header) return
  const revision = Number(header[1])
  if (!Number.isSafeInteger(revision) || revision < 1) return
  return signed(coreMessage(revision, hash(text.slice(header[0].length))), header[2]) ? revision : undefined
}

async function latest(current: number) {
  const descriptor = await get("설치 정보", "manager.json?t=" + Date.now(), "contents/install/manager.json?ref=main", current ? 3 : 15)
  const { revision, blob, bytes: size, sha256, signature, bases } = JSON.parse(descriptor.toRawString("UTF-8") ?? "null")
  const invalid = "Cutz Core 설치 파일을 확인할 수 없습니다."
  if (
    !Number.isSafeInteger(revision) || revision < 1 || typeof blob !== "string" || !/^[0-9a-f]{40}$/.test(blob) ||
    !Number.isSafeInteger(size) || size < 1 || typeof sha256 !== "string" || !/^[0-9a-f]{64}$/.test(sha256) ||
    !Array.isArray(bases) || !bases.length || !bases.every(b => typeof b === "string" && /^[0-9a-f]{64}$/.test(b)) ||
    typeof signature !== "string" || !signed(installerMessage(revision, blob, size, sha256, bases), signature)
  ) throw Error(invalid)
  if (revision <= current) return
  const file = await get(name, "Cutz%20Core.js?blob=" + blob, "git/blobs/" + blob, 15)
  const body = bytes(file)
  if (body.length !== size || digest(body) !== sha256 || verifiedRevision(file) !== revision) throw Error(invalid)
  return { revision, file, sha256 }
}

async function read(fm: FileManager, path: string) {
  if (!fm.fileExists(path)) return
  if (!fm.isFileDownloaded(path)) await fm.downloadFileFromiCloud(path)
  const file = fm.read(path)
  if (!file) throw Error("Scriptable 파일을 읽을 수 없습니다.")
  return file
}

function replace(fm: FileManager, path: string, original: Data | undefined, file: Data, sha256: string) {
  const temp = path + "." + UUID.string() + ".part"
  const backup = path + ".backup"
  function check(target: string) {
    const saved = fm.read(target)
    if (!saved || digest(bytes(saved)) !== sha256) throw Error("저장한 파일을 확인할 수 없습니다.")
  }
  try {
    fm.write(temp, file)
    check(temp)
    // 네트워크 요청 중에 사용자가 편집한 파일이나 다른 실행이 설치한 파일을 교체하지 않는다.
    if (original) {
      if (fm.read(path)?.toRawString("UTF-8") !== original.toRawString("UTF-8")) throw Error("스크립트가 변경되었습니다.")
      if (fm.fileExists(backup)) {
        const old = fm.read(backup)
        if (!old || !(verifiedRevision(old) || previousBuild(old))) throw Error("기존 백업을 확인하세요.")
        fm.remove(backup)
      }
      fm.move(path, backup)
    } else if (fm.fileExists(path)) throw Error("이미 설치된 스크립트가 있습니다.")
    try {
      fm.move(temp, path)
      check(path)
    } catch (error) {
      if (!fm.fileExists(temp) && fm.fileExists(path)) fm.move(path, temp)
      if (original && !fm.fileExists(path)) fm.move(backup, path)
      throw error
    }
  } finally {
    if (fm.fileExists(temp)) fm.remove(temp)
  }
}

export async function install() {
  const { fm, dir } = folder()
  const path = fm.joinPath(dir, name)
  const backup = path + ".backup"
  let original = await read(fm, path)
  if (!original) {
    const saved = await read(fm, backup)
    if (saved && verifiedRevision(saved) && !fm.fileExists(path)) {
      fm.move(backup, path)
      original = saved
    }
  }
  const current = original ? verifiedRevision(original) : 0
  if (current === undefined) throw Error("Cutz Core가 수정되어 유지했습니다. 다른 이름으로 보관한 뒤 다시 실행하세요.")
  let installed = original
  let revision = current
  try {
    const next = await latest(current)
    if (next) {
      replace(fm, path, original, next.file, next.sha256)
      installed = next.file
      revision = next.revision
    }
  } catch (error) {
    // 최초 설치는 실패 원인을 알린다. 갱신 실패 시 확인한 기존 설치본만 실행한다.
    if (!original || !fm.fileExists(path) || fm.read(path)?.toRawString("UTF-8") !== original.toRawString("UTF-8")) throw error
  }
  if (!installed) throw Error("Cutz Core를 설치할 수 없습니다.")

  // 기존 단축어의 고정 URL도 유지한다. 새 기기에는 예전 이름의 파일을 만들지 않는다.
  const legacy = fm.joinPath(dir, "Cutz Test.js")
  try {
    let prior = await read(fm, legacy)
    if (!prior) {
      const saved = await read(fm, legacy + ".backup")
      if (saved && (verifiedRevision(saved) || previousBuild(saved)) && !fm.fileExists(legacy)) {
        fm.move(legacy + ".backup", legacy)
        prior = saved
      }
    }
    if (prior && source(prior) !== source(installed)) {
      const old = verifiedRevision(prior)
      if (old ? old < revision : previousBuild(prior)) replace(fm, legacy, prior, installed, digest(bytes(installed)))
    }
  } catch {
    // 호환용 사본에 문제가 있어도 검증한 Cutz Core는 계속 열 수 있다.
  }
  if (fm.read(path)?.toRawString("UTF-8") !== installed.toRawString("UTF-8"))
    throw Error("실행 전 Cutz Core가 변경되었습니다. 다시 실행하세요.")
}
