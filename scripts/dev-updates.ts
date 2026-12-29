import { verify, type KeyObject } from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { join } from "node:path"
import type { Registry } from "../src/core/contracts.ts"
import { digest, verifyFile } from "../src/core/crypto.ts"
import { validateRegistry } from "../src/core/validation.ts"
import { json, signedBytes } from "./pipeline.ts"

// 개발용 GitHub 목록은 정식 Release 및 iCloud의 모듈 전용 목록과 분리한다.
export async function writeDevUpdates(dir: string, base: Registry, key: KeyObject, assets: string, id?: string) {
  const path = join(dir, "registry.json")
  await mkdir(dir, { recursive: true })
  const existing = await readFile(path, "utf8").catch((error) => {
    if (error.code !== "ENOENT") throw error
  })
  let previous: Registry | undefined
  const variants = new Map<string, Registry["shortcuts"]>()
  if (existing) {
    const envelope = JSON.parse(existing)
    for (const content of [envelope, ...Object.values(envelope.compatible ?? {})]) {
      if (!verify(null, Buffer.from(content.registry), key, Buffer.from(content.signature, "base64")))
        throw Error("기존 GitHub 개발 목록의 서명이 다릅니다.")
      const prior: unknown = JSON.parse(content.registry)
      validateRegistry(prior)
      if (!prior.devUpdate || !prior.shortcuts) throw Error("개발 업데이트 목록을 확인하세요.")
      previous ??= prior
      variants.set(JSON.stringify(prior.shortcuts), prior.shortcuts)
    }
  }
  let catalog = base
  if (base.moduleBase) {
    if (!previous || previous.manager.sha256 !== base.manager.sha256 || json(previous.shortcuts) !== json(base.shortcuts))
      throw Error("GitHub 테스트판과 같은 Manager와 단축어로 빌드하세요.")
    let modules = base.modules
    if (id) {
      const item = base.modules.find(m => m.id === id)
      if (!item) throw Error("선택한 모듈이 목록에 없습니다.")
      modules = [...previous.modules.filter(m => m.id !== id), item].sort((a, b) => a.id.localeCompare(b.id))
    }
    catalog = { ...previous, modules }
  }
  const next: Registry = { ...catalog, devUpdate: 1, revision: Math.max(Date.now(), (previous?.revision ?? 1) + 1) }
  validateRegistry(next)
  for (const item of [next.manager, ...next.modules]) {
    const dest = join(dir, item.sha256 + ".js")
    const selected = !base.moduleBase || ("id" in item && (!id || item.id === id))
    const bytes = await readFile(selected ? join(assets, item.asset) : dest)
    verifyFile(bytes, item)
    if (selected) await writeFile(dest, bytes)
  }
  if (previous && json({ ...next, revision: previous.revision }) === json(previous)) return previous
  // 기존 기기의 Apple 실행기와 설치 기록은 유지한다. JS가 같은 목록을 실행기별로 따로 서명한다.
  variants.delete(JSON.stringify(next.shortcuts))
  function signed(shortcuts: Registry["shortcuts"]) {
    const current = next.shortcuts?.find(s => s.kind === "template")
    const original = shortcuts?.find(s => s.kind === "template")
    // 설치 당시 실행기 기록과 새로 내보낼 Core 실행기의 해시를 구분한다.
    const coreTemplate = current && original && current.sha256 !== original.sha256
      ? { sha256: current.sha256, bytes: current.bytes } : undefined
    const entry = { ...next, shortcuts, coreTemplate }
    validateRegistry(entry)
    const registry = json(entry)
    return { registry, signature: signedBytes(Buffer.from(registry), key).toString("base64") }
  }
  const compatible = Object.fromEntries(Array.from(variants, ([text, shortcuts]) => [digest(Buffer.from(text)), signed(shortcuts)]))
  await writeFile(path + ".tmp", json({ ...signed(next.shortcuts), ...(variants.size ? { compatible } : {}) }))
  await rename(path + ".tmp", path)
  return next
}
