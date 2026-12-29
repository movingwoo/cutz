import { execFileSync } from "node:child_process"
import { verify, type KeyObject } from "node:crypto"
import { coreMessage, installerMessage } from "../src/bootstrap/test-installer.ts"
import { digest } from "../src/core/crypto.ts"
import { isHash, positive } from "../src/core/validation.ts"
import { signedBytes } from "./pipeline.ts"

export interface CoreManifest {
  revision: number
  blob: string
  bytes: number
  sha256: string
  signature: string
  bases: string[]
}

export function checkPrevious(manifest: CoreManifest, key: KeyObject) {
  const { revision, blob, bytes, sha256, signature, bases } = manifest
  if (!positive(revision) || !Array.isArray(bases) || !bases.length || !bases.every(isHash) ||
      !verify(null, Buffer.from(installerMessage(revision, blob, bytes, sha256, bases)), key, Buffer.from(signature, "base64")))
    throw Error("이전 Cutz Core 설치 정보가 올바르지 않습니다.")
  return manifest
}

// 버전 0.0.1과 별개로 시작 코드가 바뀔 때만 배포 번호를 올린다.
export function packageCore(input: Buffer, key: KeyObject, bases: string[], previous?: CoreManifest) {
  const source = input.toString("utf8").trim()
  const hash = digest(Buffer.from(source))
  function build(revision: number) {
    const signature = signedBytes(Buffer.from(coreMessage(revision, hash)), key).toString("base64")
    return Buffer.from(`// Cutz Core ${revision} ${signature}\n${source}\n`)
  }
  if (previous) {
    checkPrevious(previous, key)
    const bytes = build(previous.revision)
    if (digest(bytes) === previous.sha256 && JSON.stringify(bases) === JSON.stringify(previous.bases))
      return { bytes, manifest: previous }
  }
  const revision = Math.max(Date.now(), (previous?.revision ?? 0) + 1)
  const bytes = build(revision)
  // 설치 예제도 이 빌드의 Git 객체에 고정한다. 나중에 main이 바뀌어도 같은 파일을 받는다.
  const blob = execFileSync("git", ["hash-object", "--stdin"], { input: bytes, encoding: "utf8" }).trim()
  const sha256 = digest(bytes)
  const message = installerMessage(revision, blob, bytes.length, sha256, bases)
  const signature = signedBytes(Buffer.from(message), key).toString("base64")
  return { bytes, manifest: { revision, blob, bytes: bytes.length, sha256, signature, bases } }
}
