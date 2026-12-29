import { signingKey } from "./signing.ts"
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises"
import { compareRelease, inline, makeRelease, readJSON } from "./pipeline.ts"

const repository = process.env.CUTZ_REPOSITORY
const keyPath = process.env.CUTZ_SIGNING_KEY
const pub = process.env.CUTZ_PUBLIC_KEY
if (repository && !/^[a-zA-Z0-9-]+\/[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(repository))
  throw Error("저장소 형식은 owner/repo입니다.")
if (!!pub !== !!repository || (keyPath && !pub))
  throw Error("CUTZ_REPOSITORY와 CUTZ_PUBLIC_KEY가 모두 필요합니다.")
const key = keyPath && pub ? await signingKey(keyPath, pub) : undefined
await mkdir("dist", { recursive: true })
const dir = await mkdtemp("dist/candidate-")
try {
  const registry = await makeRelease({ dir, key })
  if (process.env.GITHUB_REF_TYPE === "tag" && process.env.GITHUB_REF_NAME !== registry.tag) {
    throw Error("패키지 버전과 태그가 다릅니다.")
  }
  if (process.env.CUTZ_PREVIOUS_REGISTRY)
    compareRelease(await readJSON(process.env.CUTZ_PREVIOUS_REGISTRY), registry)
  if (pub) {
    const code = await inline(false, "https://github.com/" + repository, pub)
    await writeFile(dir + "/bootstrap.js", code)
  }
  await rm("dist/release", { recursive: true, force: true })
  await rename(dir, "dist/release")
  console.log(
    registry.tag,
    "dist/release",
    key ? "서명 검증 완료" : "서명 전",
    pub ? "시작 코드 포함" : "저장소와 공개 키 미지정 · 시작 코드 제외"
  )
} finally {
  await rm(dir, { recursive: true, force: true })
}
