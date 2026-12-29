import type { KeyObject } from "node:crypto"
import { mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import { verifier } from "../src/bootstrap/signature.ts"
import type { ModuleInfo } from "../src/core/contracts.ts"
import { verifyFile } from "../src/core/crypto.ts"
import { compare, isId, validateModule } from "../src/core/validation.ts"
import { compileModule, json, publicBase64, signedBytes } from "./pipeline.ts"
import { definitions } from "./shortcuts.ts"
import { signingKey } from "./signing.ts"

function checkName(item: ModuleInfo, names: Set<string>) {
  const name = item.name.normalize("NFC").toLowerCase()
  if (
    item.name.trim() !== item.name || item.name.length > 80 || /[\\/:\x00-\x1f]/.test(item.name) ||
    names.has(name) || definitions.some((def) => def.id === item.id || def.name.normalize("NFC").toLowerCase() === name)
  )
    throw Error("단축어 이름 또는 ID 중복 및 형식 확인 필요 · " + item.id)
  names.add(name)
}

export async function verifyPublished(root: string, pub: string, checkAssets = true) {
  const dir = join(root, "modules")
  const files = (await readdir(dir)).filter((file) => file !== ".gitkeep")
  if (files.length >= 999) throw Error("GitHub 모듈 디렉터리 한도를 확인하세요.")
  const publicKey = Buffer.from(pub, "base64")
  if (files.length && publicKey.length !== 32) throw Error("배포 공개 키 CUTZ_PUBLIC_KEY를 확인하세요.")
  const check = verifier(publicKey)
  const entries = new Map<string, { item: ModuleInfo; bytes: Buffer }>()
  const names = new Set<string>()
  for (const name of files.filter((file) => file.endsWith(".json"))) {
    const id = name.slice(0, -5)
    if (!isId(id)) throw Error("잘못된 모듈 파일 이름 · " + name)
    const bytes = await readFile(join(dir, name))
    if (!check(bytes, await readFile(join(dir, id + ".sig")))) throw Error("모듈 서명 오류 · " + id)
    const data = JSON.parse(bytes.toString("utf8"))
    if (data?.schema !== 1 || data.kind !== "module" || data.module?.id !== id) throw Error("모듈 설명 오류 · " + id)
    validateModule(data.module)
    checkName(data.module, names)
    if (checkAssets) verifyFile(await readFile(join(root, "assets", data.module.asset)), data.module)
    entries.set(id, { item: data.module, bytes })
  }
  if (entries.size * 2 !== files.length) throw Error("모듈 설명과 서명 쌍을 확인하세요.")
  return entries
}

// 한 번 승인된 버전의 JS는 직전 버전 복원과 재설치를 위해 그대로 둔다.
export async function stageModule(root: string, key: KeyObject, item: ModuleInfo, code: Uint8Array) {
  validateModule(item)
  verifyFile(code, item)
  const dir = join(root, "modules")
  const assets = join(root, "assets")
  await mkdir(dir, { recursive: true })
  await mkdir(assets, { recursive: true })
  const published = await verifyPublished(root, publicBase64(key), false)
  const before = published.get(item.id)
  published.delete(item.id)
  checkName(item, new Set([...published.values()].map(({ item }) => item.name.normalize("NFC").toLowerCase())))
  if (published.size >= 499) throw Error("GitHub 모듈 디렉터리 한도를 확인하세요.")
  const bytes = Buffer.from(json({ schema: 1, kind: "module", module: item }))
  if (before && !before.bytes.equals(bytes) && compare(item.version, before.item.version) <= 0)
    throw Error("변경한 모듈의 manifest.json 버전을 올리세요 · " + item.id)
  const signature = signedBytes(bytes, key)
  const target = join(assets, item.asset)
  try {
    await writeFile(target, code, { flag: "wx" })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error
  }
  verifyFile(await readFile(target), item)
  if (before?.bytes.equals(bytes)) return false
  const temp = await mkdtemp(join(root, ".module-"))
  try {
    await writeFile(join(temp, "module.json"), bytes)
    await writeFile(join(temp, "module.sig"), signature)
    await rename(join(temp, "module.sig"), join(dir, item.id + ".sig"))
    await rename(join(temp, "module.json"), join(dir, item.id + ".json"))
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
  return true
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pub = process.env.CUTZ_PUBLIC_KEY ?? ""
  const id = process.argv[2]
  if (process.argv.length !== 3) throw Error("npm run module:release -- 모듈ID")
  if (id === "--verify") {
    const entries = await verifyPublished("published", pub)
    console.log(`모듈 서명과 파일 확인 · ${entries.size}개`)
  } else {
    if (!pub || !process.env.CUTZ_SIGNING_KEY) throw Error("CUTZ_PUBLIC_KEY와 CUTZ_SIGNING_KEY를 지정하세요.")
    const key = await signingKey(process.env.CUTZ_SIGNING_KEY, pub)
    const { item, code } = await compileModule(id)
    const changed = await stageModule("published", key, item, code)
    console.log(`${item.id} ${item.version} · ${changed ? "published/에 준비 완료" : "변경 없음"}`)
  }
}

