import { device } from "../platform/device.ts"
import { documents, read, fetchSigned, githubCommit } from "../platform/transport.ts"
import { verify } from "../packages/verify.ts"
import { verifyFile, digest } from "../packages/crypto.ts"
import { ensure } from "../packages/errors.ts"
import { locked, replace } from "../packages/io.ts"

// Apple 단축어 안에서 실행한다. 개발 설치본에만 쓰는 공개 키다.
export const testInstallerKey = "+TPcc1N8I5lsO4JXkQ6Kt6Qt3HsZlGDdbQ9phkJPV88="
export const developmentRepository = "movingwoo/cutz"
export const coreName = "Cutz Core"

export async function install() {
  const p = device("dev", testInstallerKey, developmentRepository)
  const t = { kind: "host", id: "host" } as const
  const fm = documents()
  const file = fm.joinPath(fm.documentsDirectory(), coreName + ".js")
  const saved = file + ".previous"
  const root = "host/approved/"
  function data(path: string) {
    if (!fm.fileExists(path)) return
    const value = fm.read(path)
    ensure(value)
    return new Uint8Array(value.getBytes())
  }
  // Scriptable이 덧붙이는 아이콘 주석 외에는 공백 한 글자도 달라지면 자동 교체하지 않는다.
  function body(bytes: Uint8Array) {
    const text = p.decode(bytes)
    const header = text.match(/^\/\/ Variables used by Scriptable\.\r?\n\/\/[^\n]*\n\/\/[^\n]*\n/)
    return header ? bytes.slice(p.encode(header[0]).length) : bytes
  }
  function approved(bytes: Uint8Array) {
    const source = body(bytes)
    const path = root + digest(source)
    const json = p.storage.read(path + ".json"),
      signature = p.storage.read(path + ".sig")
    if (!json || !signature) return
    const v = verify(p, t, { bytes: json, signature })
    verifyFile(source, v.descriptor)
    return v.descriptor
  }
  async function materialize(path: string) {
    if (fm.fileExists(path) && !fm.isFileDownloaded(path)) await fm.downloadFileFromiCloud(path)
  }
  await materialize(file)
  if (!fm.fileExists(file) && fm.fileExists(saved)) {
    await materialize(saved)
    locked(
      p,
      () => {
        const previous = data(saved)
        ensure(previous && approved(previous) && !fm.fileExists(file))
        fm.move(saved, file)
      },
      "host/",
    )
  }
  const current = data(file)
  const known = current && approved(current)
  function unchanged() {
    const existing = data(file)
    ensure(current ? existing && digest(existing) === digest(current) : !existing, "BUSY")
  }
  try {
    const timeout = known ? 4 : 20
    const commit = await githubCommit(p, timeout)
    const v = verify(p, t, await fetchSigned(p, t, commit, timeout))
    const next = v.descriptor
    if (known && next.revision <= known.revision) {
      unchanged()
      return
    }
    const matches = current && digest(body(current)) === next.sha256
    ensure(
      !current || known || matches,
      "VERIFY_FAILED",
      "기존 Cutz Core를 다른 이름으로 보관한 뒤 다시 실행하세요.",
    )
    const code = matches ? body(current) : await read(p, "host/Cutz.js", commit)
    verifyFile(code, next)
    if (current && !matches) await materialize(saved)
    locked(
      p,
      (owner) => {
        unchanged()
        const path = root + next.sha256
        replace(p, path + ".json", v.bytes)
        replace(p, path + ".sig", v.signature)
        if (matches) return
        const temp = file + "." + p.uuid() + ".part"
        try {
          fm.write(temp, Data.fromBytes(Array.from(code)))
          verifyFile(data(temp), next)
          owner()
          unchanged()
          if (current) {
            const backup = data(saved)
            if (backup) {
              // 다른 기기의 백업은 이 기기의 검증 기록이 없으므로 지우지 않는다.
              if (approved(backup)) fm.remove(saved)
              else fm.move(saved, saved + "." + p.uuid())
            }
            fm.move(file, saved)
          }
          let moved = false
          try {
            fm.move(temp, file)
            moved = true
            verifyFile(data(file), next)
          } catch (error) {
            if (moved && fm.fileExists(file)) fm.remove(file)
            if (current && !fm.fileExists(file)) fm.move(saved, file)
            throw error
          }
        } finally {
          if (fm.fileExists(temp)) fm.remove(temp)
        }
      },
      "host/",
    )
  } catch (e) {
    // 네트워크 또는 검증 오류가 나도 이미 승인한 동일 파일만 실행한다.
    if (!known) throw e
    unchanged()
  }
}
