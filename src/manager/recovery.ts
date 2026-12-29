import type { InstallState, ManagerServices } from "../core/contracts.ts"
import { refresh } from "../core/catalog.ts"
import { ensure } from "../core/errors.ts"
import { restore } from "../core/installation.ts"
import { registryForRef, findItem } from "../core/registry.ts"
import { currentState } from "../core/state.ts"
import { approveModule } from "./installer.ts"

export async function restoreModule(p: ManagerServices, state: InstallState, id: string) {
  const previous = state.modules[id].previous
  ensure(previous)
  if (!(await p.ui.confirm("자동화 복원", `${id} · ${previous.version} 버전과 해당 설정을 복원할까요?`, "복원")))
    return
  restore(p, state.generation, id)
  await p.ui.show("복원 완료", `${id} · ${previous.version}`)
}

export async function reinstall(p: ManagerServices, state: InstallState, id: string) {
  const old = state.modules[id].current
  const choice = await p.ui.choose("자동화 재설치", id, ["같은 버전 재설치", "최신 배포본에서 설치"])
  if (choice < 0) return
  const registry = choice === 0 ? registryForRef(p, id, old) : await refresh(p, true)
  const fresh = currentState(p)
  ensure(fresh.modules[id]?.current.installId === old.installId, "BUSY")
  await approveModule(p, fresh, registry, findItem(registry, id), "repair")
}
