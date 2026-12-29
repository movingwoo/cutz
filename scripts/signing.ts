import { createPrivateKey } from "node:crypto"
import { access, readFile } from "node:fs/promises"
import { publicBase64 } from "./pipeline.ts"

export async function signingKey(keyPath: string, pub: string) {
  const key = createPrivateKey(await readFile(keyPath))
  if (publicBase64(key) !== pub) throw Error("서명 키와 배포 공개 키가 다릅니다.")
  const test = ".cutz/dev-private.pem"
  const hasDevKey = await access(test).then(
    () => true,
    () => false,
  )
  if (hasDevKey) {
    if (publicBase64(createPrivateKey(await readFile(test))) === pub)
      throw Error("개발 키는 배포에 사용할 수 없습니다.")
  }
  return key
}
