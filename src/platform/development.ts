import type { Platform, ReleaseSource } from "../core/contracts.ts"
import { checkRevision } from "../core/catalog.ts"
import { digest, verifyFile } from "../core/crypto.ts"
import { CutzError, ensure } from "../core/errors.ts"
import { parse, putJson, readJson, replace } from "../core/io.ts"
import { inspect, saveRegistry } from "../core/registry.ts"
import { currentState, transaction } from "../core/state.ts"
import { isHash, validTag, validAsset, validShortcutAsset } from "../core/validation.ts"
import { safePath } from "./storage.ts"

declare const __SAMPLE__: Record<string, string> | null

async function download(relative: string, root: "CutzDev" | "CutzModules" = "CutzDev"): Promise<Uint8Array> {
  try {
    const fm = FileManager.iCloud()
    const path = fm.joinPath(fm.documentsDirectory(), root + "/" + safePath(relative))
    await fm.downloadFileFromiCloud(path)
    const file = fm.read(path)
    ensure(file)
    return new Uint8Array(file.getBytes())
  } catch {
    throw new CutzError("VERIFY_FAILED", `iCloud Drive의 Scriptable/${root} 폴더와 동기화 상태를 확인하세요.`)
  }
}

export function development(p: Platform, expectedHash: string): ReleaseSource {
  const active = "inbox/active.json"
  const local = (path: string) => {
    const file = p.storage.read("inbox/" + safePath(path))
    ensure(file, "VERIFY_FAILED", "개발 파일이 없습니다. 관리 도구에서 같은 빌드의 개발 파일을 다시 가져오세요.")
    return file
  }
  async function copyRelease(tag: string, read: (path: string) => Promise<Uint8Array>) {
    ensure(validTag(tag))
    const registry = await read(tag + "/registry.json")
    const signature = await read(tag + "/registry.sig")
    const hash = digest(registry)
    ensure(hash === expectedHash, "VERIFY_FAILED", "시작 코드와 같은 빌드의 CutzDev 폴더를 선택하세요.")
    const data = inspect(p, { registry, signature })
    ensure(data.tag === tag)
    const state = currentState(p)
    checkRevision(state, data, hash)
    const dir = `inbox/${tag}/`
    const files = new Map<string, Uint8Array>()
    for (const item of [data.manager, ...data.modules, ...(data.shortcuts ?? [])]) {
      const asset = await read(tag + "/" + item.asset)
      verifyFile(asset, item)
      files.set(item.asset, asset)
    }
    transaction(p, (tx) => {
      tx.expect(state.generation)
      checkRevision(tx.state, data, hash)
      for (const [asset, bytes] of files) replace(p, dir + asset, bytes)
      replace(p, dir + "registry.json", registry)
      replace(p, dir + "registry.sig", signature)
      putJson(p, active, tag)
    })
  }

  p.importReleases = async () => {
    const index = parse(p, await download("index.json"))
    ensure(Array.isArray(index) && index.length > 0 && index.every(validTag))
    const choice = await p.ui.choose("개발 파일 가져오기", "이 기기에 복사할 배포본을 선택하세요.", index)
    if (choice < 0) return false
    await copyRelease(index[choice], download)
    return true
  }

  // 이 시작 코드에 고정된 원본 목록과 같은 키로 승인한 모듈만 받는다.
  p.importModules = async () => {
    const state = currentState(p)
    ensure(state.manager, "SETUP_REQUIRED")
    const registry = await download("registry.json", "CutzModules")
    const signature = await download("registry.sig", "CutzModules")
    const raw = { registry, signature }
    const data = inspect(p, raw)
    ensure(data.moduleBase === expectedHash)
    const sha256 = digest(registry)
    checkRevision(state, data, sha256)
    const loaded = new Map<string, Uint8Array>()
    for (const item of data.modules) {
      const path = "inbox/modules/" + item.sha256 + ".js"
      const original = p.storage.read(`inbox/${data.tag}/${item.asset}`)
      if (original && digest(original) === item.sha256) continue
      const saved = p.storage.read(path)
      if (saved && digest(saved) === item.sha256) continue
      const content = await download(item.asset, "CutzModules")
      verifyFile(content, item)
      loaded.set(path, content)
    }
    transaction(p, (tx) => {
      tx.expect(state.generation)
      checkRevision(tx.state, data, sha256)
      for (const [path, content] of loaded) replace(p, path, content)
      const base = "inbox/modules/" + sha256
      replace(p, base + ".json", registry)
      replace(p, base + ".sig", signature)
      saveRegistry(p, raw, data.revision)
      if (tx.state.latestVerified?.sha256 === sha256) return
      tx.state.latestVerified = { revision: data.revision, sha256 }
      tx.commit()
    })
    await p.ui.show(
      "개발 모듈 목록 확인 완료",
      "변경한 모듈은 업데이트에서 승인하세요. 새 모듈은 둘러보기에서 추가할 수 있습니다."
    )
  }

  return {
    baseRegistry(tag) {
      ensure(validTag(tag))
      return local(tag + "/registry.json")
    },
    async readRegistry() {
      const latest = currentState(p).latestVerified
      if (latest && latest.sha256 !== expectedHash) {
        if (p.source.devUpdates) {
          const path = `releases/${latest.revision}/registry`
          const registry = p.storage.read(path + ".json")
          const signature = p.storage.read(path + ".sig")
          if (registry && signature && digest(registry) === latest.sha256) return { registry, signature }
        }
        const path = "modules/" + latest.sha256
        return { registry: local(path + ".json"), signature: local(path + ".sig") }
      }
      let tag = readJson(p, active)
      const files = __SAMPLE__
      // 설치 승인 전에도 active가 남는다. 설치를 끝내지 못했다면 더 새 단독 실행 파일로 재시도한다.
      // 고정 버전의 경우 같은 목록에 속한 원본도 다시 복사해 누락된 파일을 채운다.
      const retry = files && tag === files.tag && !currentState(p).manager
      if (tag === undefined || retry) {
        if (files) {
          await copyRelease(files.tag, async (path) => {
            const data = Data.fromBase64String(files[path])
            ensure(data)
            return new Uint8Array(data.getBytes())
          })
        } else if (!(await p.importReleases!())) {
          throw new CutzError("SETUP_REQUIRED", "개발 파일 가져오기를 취소했습니다.")
        }
        tag = readJson(p, active)
      }
      ensure(validTag(tag))
      return { registry: local(tag + "/registry.json"), signature: local(tag + "/registry.sig") }
    },
    async readAsset(tag, asset, sha256) {
      ensure(validTag(tag) && (validAsset(asset) || validShortcutAsset(asset)))
      // 설치 기록을 유지한 기기에서는 inbox에 같은 이름의 예전 파일이 남아 있다.
      const bundled = p.source.devUpdates && __SAMPLE__?.[tag + "/" + asset]
      if (bundled && isHash(sha256)) {
        const data = Data.fromBase64String(bundled)
        if (data) {
          const bytes = new Uint8Array(data.getBytes())
          if (digest(bytes) === sha256) return bytes
        }
      }
      if (isHash(sha256) && validAsset(asset)) {
        const file = p.storage.read("inbox/modules/" + sha256 + ".js")
        if (file) return file
      }
      return local(tag + "/" + asset)
    },
  }
}
