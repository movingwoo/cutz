import type { ManagerServices, ModuleInfo } from "../core/contracts.ts"
import { refresh } from "../core/catalog.ts"
import { moduleUpdate } from "../core/registry.ts"
import { checkCompatibility, describeInstall, install } from "../core/installation.ts"
import { currentState } from "../core/state.ts"
import { compare } from "../core/validation.ts"
import { approveModule } from "./installer.ts"

export async function updates(p: ManagerServices) {
  const registry = await refresh(p)
  const state = currentState(p)
  const choices: { title: string; item?: ModuleInfo }[] = []
  const oldManager = p.loadedManager
  if (compare(registry.manager.version, oldManager.version) > 0) {
    choices.push({ title: `Manager · ${oldManager.version} / ${registry.manager.version}` })
  }
  for (const item of registry.modules) {
    const old = state.modules[item.id]
    if (old && moduleUpdate(p, registry, item, old.current)) {
      choices.push({ title: `${item.name} · ${old.current.version} / ${item.version}`, item })
    }
  }
  if (!choices.length) {
    await p.ui.show("업데이트", "설치한 항목이 모두 최신 버전입니다.")
    return false
  }
  const index = await p.ui.choose(
    "업데이트",
    "현재 버전 / 새 버전",
    choices.map((c) => c.title)
  )
  if (index < 0) return false
  const { item } = choices[index]
  if (item) {
    await approveModule(p, state, registry, item)
    return false
  }
  checkCompatibility(p, state, registry.manager)
  if (!(await p.ui.confirm("Manager 업데이트", describeInstall(p, state, registry.manager), "업데이트")))
    return false
  await install(p, { registry, generation: state.generation })
  await p.ui.show("Manager 업데이트 완료", "다음에 Cutz를 열면 새 버전이 실행됩니다.")
  return true
}
