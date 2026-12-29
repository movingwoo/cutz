import type { InstallState, ModuleIndex, ModuleInfo, Platform, Registry, SignedRegistry } from "./contracts.ts"
import { digest } from "./crypto.ts"
import { ensure } from "./errors.ts"
import { parse, replace } from "./io.ts"
import { compare, isHash, isId, record, validateModule, validateRegistry } from "./validation.ts"

// Git의 파일 번호는 전송을 생략하기 위한 힌트다. 기기에서는 서명과 ID를 매번 확인한다.
function inspectModule(p: Platform, id: string, raw: SignedRegistry): ModuleInfo {
  ensure(p.verifySignature(raw.registry, raw.signature), "VERIFY_FAILED", id + " 모듈 설명의 서명을 확인하세요.")
  const value = parse(p, raw.registry)
  ensure(record(value) && value.schema === 1 && value.kind === "module")
  validateModule(value.module)
  ensure(value.module.id === id)
  return value.module
}

function readModule(p: Platform, id: string, hash: string) {
  ensure(isHash(hash))
  const path = "module-feed/" + hash
  const registry = p.storage.read(path + "/module.json")
  const signature = p.storage.read(path + "/module.sig")
  ensure(registry && signature && digest(registry) === hash)
  return inspectModule(p, id, { registry, signature })
}

function combined(base: Registry, modules: ModuleInfo[]) {
  ensure(base.moduleFeed === 1 && !base.modules.length)
  const data = { ...base, modules }
  validateRegistry(data)
  return data
}

export function withModule(p: Platform, base: Registry, id: string, ref?: string) {
  return ref ? combined(base, [readModule(p, id, ref)]) : base
}

export function withModules(p: Platform, base: Registry, index?: ModuleIndex) {
  if (!base.moduleFeed) return base
  return combined(base, Object.entries(index ?? {}).map(([id, ref]) => readModule(p, id, ref.sha256)))
}

export async function fetchModules(p: Platform, state: InstallState, base: Registry) {
  ensure(p.source.modules && !p.moduleBase)
  const entries = await p.source.modules.list()
  const previous: ModuleIndex = state.moduleIndex ?? Object.create(null)
  const index: ModuleIndex = Object.create(null)
  const modules: ModuleInfo[] = []
  const writes = new Map<string, SignedRegistry>()
  for (const entry of entries.sort((a, b) => a.id.localeCompare(b.id))) {
    const { id, key } = entry
    ensure(isId(id) && !index[id] && key.length > 0 && key.length <= 160)
    const old = Object.hasOwn(previous, id) ? previous[id] : undefined
    if (old?.key === key) {
      try {
        const item = readModule(p, id, old.sha256)
        ensure(item.version === old.version)
        index[id] = old
        modules.push(item)
        continue
      } catch {
        // 설명 사본이 손상되면 같은 버전과 해시의 원본을 다시 받는다.
      }
    }
    const raw = await entry.read()
    const item = inspectModule(p, id, raw)
    const sha256 = digest(raw.registry)
    if (old) {
      ensure(
        compare(item.version, old.version) > 0 || (item.version === old.version && sha256 === old.sha256),
        "VERIFY_FAILED",
        id + " 모듈 버전이 이전보다 낮거나 같은 버전의 내용이 바뀌었습니다."
      )
    }
    for (const ref of [state.modules[id]?.current, state.modules[id]?.previous]) {
      if (!ref) continue
      ensure(compare(item.version, ref.version) >= 0)
      if (item.version === ref.version)
        ensure(item.sha256 === ref.sha256 && (!ref.moduleRef || ref.moduleRef === sha256))
    }
    index[id] = { key, sha256, version: item.version }
    writes.set(sha256, raw)
    modules.push(item)
  }
  // 불완전한 디렉터리 응답으로 이전 버전 기록이 사라지는 일을 막는다.
  ensure(Object.keys(previous).every((id) => index[id]), "VERIFY_FAILED", "배포된 모듈 설명이 누락됐습니다.")
  const registry = combined(base, modules)
  return {
    registry,
    generation: state.generation,
    changed: JSON.stringify(previous) !== JSON.stringify(index),
    save() {
      for (const [hash, raw] of writes) {
        const path = "module-feed/" + hash
        replace(p, path + "/module.json", raw.registry)
        replace(p, path + "/module.sig", raw.signature)
      }
      return index
    },
  }
}

