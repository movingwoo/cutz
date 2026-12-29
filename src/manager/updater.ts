import type { InstallState, ManagerServices, ModuleInfo, Registry, ShortcutInfo } from "../core/contracts.ts"
import { refresh } from "../core/catalog.ts"
import { ensure } from "../core/errors.ts"
import { managerUpdate, moduleUpdate, registryForRef } from "../core/registry.ts"
import { checkCompatibility, describeInstall, install } from "../core/installation.ts"
import { currentState } from "../core/state.ts"
import { shortcutList, usesTemplate } from "../core/shortcut-list.ts"
import { compare } from "../core/validation.ts"
import { approveModule } from "./installer.ts"
import { deliver } from "./shortcuts.ts"

export async function updateManager(p: ManagerServices, registry: Registry, generation: number) {
  const state = currentState(p)
  ensure(state.generation === generation && state.manager?.current.installId === p.loadedManager.installId, "BUSY")
  ensure(managerUpdate(p, registry, p.loadedManager))
  checkCompatibility(p, state, registry.manager)
  if (!(await p.ui.confirm("Manager 업데이트", describeInstall(p, state, registry.manager), "업데이트")))
    return false
  await install(p, { registry, generation })
  return true
}

interface ItemUpdate {
  module?: ModuleInfo
  file?: ShortcutInfo
}

// 상세 화면, 업데이트 탭과 GitHub 확인에서 같은 ID를 한 번만 표시한다.
export function itemUpdates(p: ManagerServices, state: InstallState, registry: Registry) {
  const changes = new Map<string, ItemUpdate>()
  for (const item of registry.modules) {
    const current = state.modules[item.id]?.current
    if (current && moduleUpdate(p, registry, item, current)) changes.set(item.id, { module: item })
  }
  if (p.shortcuts) {
    for (const file of shortcutList(registry)) {
      const status = state.shortcuts?.[file.id]
      if (!status?.current || status.pending) continue
      const current = status.current
      const newer = compare(file.version, current.version) > 0
      const replacement = registry.coreTemplate && usesTemplate(file) && file.sha256 !== current.sha256
      let changed = newer || replacement
      const sameCatalog = current.revision === registry.revision && current.moduleRef === state.moduleIndex?.[file.id]?.sha256
      if (file.preconfigured && !sameCatalog) {
        try {
          const previous = shortcutList(registryForRef(p, file.id, current)).find(s => s.id === file.id)
          // 전용 단축어는 공통 파일을 바꿔도 다시 받을 필요가 없다.
          if (previous)
            changed = !previous.preconfigured || file.iCloudURL !== previous.iCloudURL || file.name !== previous.name
        } catch {
          /* 이전 목록을 읽지 못해도 현재 목록에서 확인 가능한 변경은 표시한다. */
        }
      }
      if (changed) changes.set(file.id, { ...changes.get(file.id), file })
    }
  }
  return changes
}

export async function updateItem(p: ManagerServices, state: InstallState, registry: Registry, change: ItemUpdate) {
  const { module, file } = change
  if (module) {
    if (!(await approveModule(p, state, registry, module, file ? "withShortcut" : "install"))) return
    const after = currentState(p)
    ensure(after.generation === state.generation + 1 && after.modules[module.id]?.current.sha256 === module.sha256, "BUSY")
    state = after
  }
  if (file) {
    if (!(await deliver(p, state.generation, file.id))) return
    const after = currentState(p)
    ensure(after.generation === state.generation + 1 && after.shortcuts?.[file.id]?.pending?.sha256 === file.sha256, "BUSY")
    state = after
  }
  return state
}

// 여러 항목을 선택해도 각각의 권한과 설정을 확인한다. Manager는 현재 실행을 끝내기 직전에 바꾼다.
export async function updates(p: ManagerServices) {
  const registry = await refresh(p, true)
  let state = currentState(p)
  const manager = managerUpdate(p, registry, p.loadedManager)
  const changes = [...itemUpdates(p, state, registry).values()].filter(
    ({ file }) => file?.kind !== "helper" && file?.kind !== "launcher"
  )
  const count = changes.length + Number(manager)
  if (!count) {
    const available = registry.modules.filter((m) => !state.modules[m.id]).length
    const pending = shortcutList(registry).some(file => state.shortcuts?.[file.id]?.pending)
    const message = pending
      ? "단축어 앱에서 추가를 마친 뒤 내 단축어에서 ‘추가 확인’을 누르세요."
      : "설치한 항목이 모두 최신 버전입니다."
    await p.ui.show("업데이트", message + (available ? `\n둘러보기에서 모듈 ${available}개를 설치할 수 있습니다.` : ""))
    return false
  }
  const choices: { title: string; item?: ItemUpdate; all?: boolean }[] = []
  if (manager) choices.push({ title: "Manager 업데이트" })
  for (const item of changes) choices.push({ title: (item.module ?? item.file)!.name + " 업데이트", item })
  if (count > 1) choices.push({ title: `모두 업데이트 · ${count}개`, all: true })
  const index = await p.ui.choose(
    "Cutz Manager",
    "업데이트할 항목을 선택하세요. 모두 업데이트를 선택해도 항목별로 승인합니다.",
    choices.map((c) => c.title)
  )
  const choice = choices[index]
  if (!choice) return false
  for (const item of changes) {
    if (!choice.all && choice.item !== item) continue
    const after = await updateItem(p, state, registry, item)
    if (!after) return false
    state = after
  }
  return manager && !choice.item ? updateManager(p, registry, state.generation) : false
}
