import { pathToFileURL } from "node:url"
import { join } from "node:path"
import { moduleTarget } from "../src/contracts/package.ts"
import { compileModule, ids, readPackage, trust, writePackage } from "./pipeline.ts"
import { signingKey } from "./signing.ts"
import { signedModuleFile } from "./shortcuts.ts"
import { digest } from "../src/packages/crypto.ts"

export async function verifyPublished(dir: string, pub: string) {
  const list = await ids(join(dir, "modules")).catch((e) => {
    if (e.code !== "ENOENT") throw e
    return [] as string[]
  })
  const names = new Map<string, string>()
  for (const id of list) {
    const item = await readPackage(dir, moduleTarget(id), trust(pub, "release"))
    const { manifest: m, shortcut } = item.descriptor
    if (!shortcut || digest(await signedModuleFile(m, false)) !== shortcut.sha256)
      throw Error("단축어 확인 필요 · " + id)
    const name = m.name.normalize("NFC").toLowerCase()
    if (names.has(name)) throw Error("모듈 이름 중복")
    names.set(name, id)
  }
  return names
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = "published/release"
  const pub = process.env.CUTZ_PUBLIC_KEY ?? ""
  const id = process.argv[2]
  const names = await verifyPublished(root, pub)
  if (id === "--verify") console.log("모듈 서명과 파일 확인", names.size)
  else {
    if (!pub || !process.env.CUTZ_SIGNING_KEY) throw Error("CUTZ_PUBLIC_KEY와 CUTZ_SIGNING_KEY를 지정하세요.")
    const key = await signingKey(process.env.CUTZ_SIGNING_KEY, pub)
    const item = await compileModule(id, "release")
    const other = names.get(item.manifest.name.normalize("NFC").toLowerCase())
    if (other && id !== other) throw Error("모듈 이름 중복")
    await writePackage(root, "release", key, item)
  }
}
