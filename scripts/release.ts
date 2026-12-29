import { mkdir, writeFile } from "node:fs/promises"
import { compileBase, readJSON, writePackage, json } from "./pipeline.ts"
import { signingKey } from "./signing.ts"
import { digest } from "../src/packages/crypto.ts"
import { pathFor } from "../src/packages/format.ts"

const repository = process.env.CUTZ_REPOSITORY
const pub = process.env.CUTZ_PUBLIC_KEY
const keyPath = process.env.CUTZ_SIGNING_KEY
if (!pub || !repository) throw Error("CUTZ_REPOSITORY와 CUTZ_PUBLIC_KEY가 필요합니다.")
const key = keyPath ? await signingKey(keyPath, pub) : undefined
const release = await readJSON("release.json")
if (
  process.env.GITHUB_REF_TYPE === "tag" &&
  process.env.GITHUB_REF_NAME !== "v" + (await readJSON("package.json")).version
)
  throw Error("패키지 버전과 태그가 다릅니다.")
for (const kind of ["host", "manager"] as const) {
  const product = await compileBase(kind, "release", pub, repository)
  if (key) {
    await writePackage("published/release", "release", key, product, release[kind].revision ?? release.revision)
  } else {
    const dir = "dist/release/unsigned/" + pathFor(product.manifest)
    await mkdir(dir, { recursive: true })
    await writeFile(dir + (kind === "host" ? "Cutz.js" : "index.js"), product.code)
    await writeFile(dir + "candidate.json", json({ manifest: product.manifest, sha256: digest(product.code) }))
  }
}
console.log(key ? "서명된 패키지 준비 완료" : "서명 전 후보 생성 완료")
