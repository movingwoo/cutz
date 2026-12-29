import type { ManagerServices, ModuleInfo, Registry } from "../core/contracts.ts"
import { refresh } from "../core/catalog.ts"
import { ensure } from "../core/errors.ts"
import { managerUpdate, moduleUpdate } from "../core/registry.ts"
import { checkCompatibility, describeInstall, install } from "../core/installation.ts"
import { currentState } from "../core/state.ts"
import { approveModule } from "./installer.ts"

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

// 여러 항목을 선택해도 각각의 권한과 설정을 확인한다. Manager는 현재 실행을 끝내기 직전에 바꾼다.
export async function updates(p: ManagerServices) {
  const registry = await refresh(p, true)
  let state = currentState(p)
  const manager = managerUpdate(p, registry, p.loadedManager)
  const modules = registry.modules.filter((item) => {
    const local = state.modules[item.id]
    return local && moduleUpdate(p, registry, item, local.current)
  })
  const count = modules.length + Number(manager)
  if (!count) {
    const available = registry.modules.filter((m) => !state.modules[m.id]).length
    await p.ui.show("업데이트", "설치한 항목이 모두 최신 버전입니다." +
      (available ? `\n둘러보기에서 모듈 ${available}개를 설치할 수 있습니다.` : ""))
    return false
  }
  const label = (name: string, version: string, hash: string) =>
    name + " · " + (registry.devUpdate ? hash.slice(0, 8) : version)
  const choices: { title: string; item?: ModuleInfo; all?: boolean }[] = []
  if (manager) choices.push({ title: label("Manager", registry.manager.version, registry.manager.sha256) })
  for (const item of modules) choices.push({ title: label(item.name, item.version, item.sha256), item })
  if (count > 1) choices.push({ title: `모두 업데이트 · ${count}개`, all: true })
  const index = await p.ui.choose(
    "Cutz Manager",
    "업데이트할 항목을 선택하세요. 모두 업데이트를 선택해도 항목별로 승인합니다.",
    choices.map((c) => c.title)
  )
  const choice = choices[index]
  if (!choice) return false
  for (const item of modules) {
    if (!choice.all && choice.item !== item) continue
    await approveModule(p, state, registry, item)
    const after = currentState(p)
    if (after.generation === state.generation) return false
    ensure(after.generation === state.generation + 1 && after.modules[item.id]?.current.sha256 === item.sha256, "BUSY")
    state = after
  }
  return manager && !choice.item ? updateManager(p, registry, state.generation) : false
}
