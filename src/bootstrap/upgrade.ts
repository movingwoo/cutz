import type { ManagerServices } from "../core/contracts.ts"
import { catalog, checkRevision, refreshBundled } from "../core/catalog.ts"
import { digest } from "../core/crypto.ts"
import { describe, ensure } from "../core/errors.ts"
import { checkCompatibility, describeInstall, install } from "../core/installation.ts"
import { fetchRegistry, inspect, managerUpdate } from "../core/registry.ts"
import { currentState } from "../core/state.ts"

// 새 Core가 제공하는 목록은 바로 표시하되, 설치한 Manager는 승인한 경우에만 교체한다.
export async function upgradeBundled(p: ManagerServices) {
  let data
  try {
    data = refreshBundled(p)
  } catch (error) {
    await p.ui.show("Core의 모듈 목록 확인 실패", describe(error) + "\n업데이트에서 GitHub 업데이트 확인을 선택하세요.")
    return false
  }
  if (!data || !managerUpdate(p, data, p.loadedManager)) return false
  const state = currentState(p)
  checkCompatibility(p, state, data.manager)
  const detail = "새 Core에 포함된 모듈 목록을 확인했습니다. 단축어를 다시 받으려면 Manager를 업데이트하세요."
  if (!(await p.ui.confirm("Manager 업데이트", detail + "\n\n" + describeInstall(p, state, data.manager), "업데이트")))
    return false
  await install(p, { registry: data, generation: state.generation })
  await p.ui.show("Manager 업데이트 완료", "다시 열고 둘러보기에서 새 모듈을 확인하세요.")
  return true
}

// 복원한 구형 Manager는 개발 목록이 항상 최초 목록과 같다고 가정한다.
// 이 세션에서는 시작 코드가 원본 설치 경로, 서명, 목록 종류, 단축어 일치까지 검사한다.
export function legacyServices(p: ManagerServices): ManagerServices {
  if (!catalog(p, currentState(p))?.devUpdate) return p
  return {
    ...p,
    moduleBase: undefined,
    importModules: undefined,
    importReleases: undefined,
    verifySignature(registry, signature) {
      try {
        inspect(p, { registry, signature })
        return true
      } catch {
        return false
      }
    },
  }
}

// GitHub 메뉴가 없는 이전 설치본에서만 관리 화면을 열기 전에 전환을 제안한다.
export async function upgradeLegacy(p: ManagerServices) {
  const source = p.source.devUpdates
  ensure(source)
  const choice = await p.ui.choose(
    "Cutz Manager",
    "기존 모듈과 설정을 유지합니다. Manager를 한 번 업데이트하면 다음부터 업데이트 메뉴에서 GitHub를 확인할 수 있습니다.",
    ["GitHub 업데이트 확인", "기존 Manager 열기"]
  )
  if (choice !== 0) return choice !== 1
  const state = currentState(p)
  ensure(state.manager?.current.installId === p.loadedManager.installId, "BUSY")
  const { data, raw } = await fetchRegistry(p, source)
  ensure(data.devUpdate && managerUpdate(p, data, p.loadedManager))
  checkRevision(state, data, digest(raw.registry))
  checkCompatibility(p, state, data.manager)
  if (await p.ui.confirm("Manager 업데이트", describeInstall(p, state, data.manager), "업데이트")) {
    await install(p, { registry: data, generation: state.generation, transition: raw })
    await p.ui.show("Manager 업데이트 완료", "다시 열고 업데이트 메뉴에서 설치한 모듈을 확인하세요.")
  }
  return true
}
