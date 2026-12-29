import { createHash, createPrivateKey, verify, type KeyObject } from "node:crypto"
import { cp, mkdir, mkdtemp, readFile, rename, rm } from "node:fs/promises"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { DEV_VERSION, makeRelease, publicBase64 } from "./pipeline.ts"
import { writeDevUpdates } from "./dev-updates.ts"
import { testInstallerKey } from "../src/bootstrap/test-installer.ts"
import { isId, validateRegistry } from "../src/core/validation.ts"

// 기존 배포본의 Manager와 Apple 서명 파일을 다시 빌드하지 않는다.
export async function moduleFiles(
  baseDir: string, key: KeyObject, outDir: string, revision: number, id?: string, moduleRoot?: string
) {
  const path = join(baseDir, "CutzDev", "v" + DEV_VERSION)
  const raw = await readFile(join(path, "registry.json"))
  if (!verify(null, raw, key, await readFile(join(path, "registry.sig"))))
    throw Error("개발 키가 기본 설치본과 다릅니다.")
  const base: unknown = JSON.parse(raw.toString("utf8"))
  validateRegistry(base)
  if (base.revision !== 1 || base.tag !== "v" + DEV_VERSION || !base.shortcuts?.some((s) => s.kind === "template"))
    throw Error("공통 실행기가 포함된 개발 빌드가 필요합니다.")
  const baseHash = createHash("sha256").update(raw).digest("hex")
  let previous = base.modules
  if (id !== undefined) {
    if (!isId(id)) throw Error("모듈 ID를 확인하세요.")
    const dir = join(baseDir, "CutzModules")
    const last = await readFile(join(dir, "registry.json")).catch((err) => {
      if (err.code !== "ENOENT") throw err
    })
    if (last) {
      if (!verify(null, last, key, await readFile(join(dir, "registry.sig")))) throw Error("이전 개발 목록 서명 오류")
      const snapshot: unknown = JSON.parse(last.toString("utf8"))
      validateRegistry(snapshot)
      // 기본 설치본을 새로 빌드한 직후에는 새 기본 목록에서 출발한다.
      if (snapshot.moduleBase === baseHash) {
        if (revision <= snapshot.revision) throw Error("이전 개발 모듈 목록보다 큰 번호가 필요합니다.")
        previous = snapshot.modules
      }
    }
  }
  const select = id === undefined ? undefined : { id, previous }
  return makeRelease({ mode: "modules", dir: outDir, key, base, baseHash, revision, select, moduleRoot })
}

export async function buildModules(id?: string, github = false) {
  const key = createPrivateKey(await readFile(".cutz/dev-private.pem"))
  if (github && (process.env.CI || publicBase64(key) !== testInstallerKey))
    throw Error("GitHub 테스트판의 개발 키가 필요합니다.")
  const base = "dist/dev"
  const target = join(base, "CutzModules")
  const temp = await mkdtemp(join(base, "modules-"))
  try {
    const data = await moduleFiles(base, key, temp, Date.now(), id)
    const selected = data.modules.filter((m) => id === undefined || m.id === id)
    const files = [...selected.map((m) => m.asset), "registry.sig", "registry.json"]
    await mkdir(target, { recursive: true })
    for (const path of files) {
      await rename(join(temp, path), join(target, path))
    }
    if (github) {
      const next = await writeDevUpdates("install/updates", data, key, target, id)
      console.log(`install/updates · 발행 번호 ${next.revision} · 로컬 파일 준비 완료`)
    }
    if (process.env.CUTZ_SYNC_DIR) {
      const dest = resolve(process.env.CUTZ_SYNC_DIR, "CutzModules")
      if (dest === resolve(target)) throw Error("빌드 폴더와 동기화 위치가 같습니다.")
      await mkdir(dest, { recursive: true })
      for (const path of files) {
        await cp(join(target, path), join(dest, path))
      }
    }
    console.log(`JS 모듈 ${selected.map((m) => m.id).join(", ") || "0개"} · ${target} · ${data.tag}`)
  } finally {
    await rm(temp, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const ids = args.filter(arg => arg !== "--github")
  if (ids.length > 1) throw Error("npm run modules:dev -- 모듈ID [--github]")
  await buildModules(ids[0], args.includes("--github"))
}
