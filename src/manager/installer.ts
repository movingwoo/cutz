import type { Dictionary, InstallState, ManagerServices, ModuleInfo, Registry } from "../core/contracts.ts"
import { catalog, refresh } from "../core/catalog.ts"
import { ensure } from "../core/errors.ts"
import { describeInstall, checkCompatibility, install } from "../core/installation.ts"
import { metadata, moduleUpdate } from "../core/registry.ts"
import { readSettings, writeSettings } from "../core/settings.ts"
import { currentState, transaction } from "../core/state.ts"
import { validCloudLink, validFields } from "../core/validation.ts"
import { form } from "./ui/forms.ts"

export async function approveModule(
  p: ManagerServices,
  state: InstallState,
  registry: Registry,
  item: ModuleInfo,
  repair = false
) {
  const { id, name, settingsFields } = item
  checkCompatibility(p, state, item)
  const old = state.modules[id]?.current
  const same = old?.version === item.version && !moduleUpdate(p, registry, item, old)
  const action = same ? "재설치" : old ? "업데이트" : "설치"
  if (!(await p.ui.confirm(name, describeInstall(p, state, item), action))) return
  const settingsId = old?.settingsId ?? state.retainedSettings[id]
  let values: Dictionary = {}
  if (settingsId) {
    try {
      values = readSettings(p, id, settingsId)
    } catch {
      /* 설정이 손상되면 새로 입력받는다. */
    }
    if (!old && validFields(settingsFields, values)) {
      const use = await p.ui.choose(name, "기기에 보관한 설정이 있습니다.", ["기존 설정 사용", "새 설정 입력"])
      if (use < 0) return
      if (use !== 0) values = {}
    }
  }
  if (!same && settingsFields?.length) {
    const input = await form(p, name, settingsFields, values)
    if (!input) return
    values = input
  }
  await install(p, { registry, id, generation: state.generation, settings: values, repair })
  if (!old && p.shortcuts && validCloudLink(item.iCloudURL)) {
    const choice = await p.ui.choose(
      "모듈 설치 완료",
      `${name} · ${item.version}\n단축어 앱에 아직 추가하지 않았다면 iCloud 링크를 여세요.`,
      ["확인", "단축어 추가 화면 열기"]
    )
    if (choice === 1) p.shortcuts.open(item.iCloudURL)
    return
  }
  await p.ui.show(`${action} 완료`, `${name} · ${item.version}`)
}

export async function discover(p: ManagerServices) {
  let state = currentState(p)
  let registry
  try {
    registry = catalog(p, state)
  } catch {
    /* 새로고침으로 손상된 목록을 교체할 수 있다. */
  }
  while (true) {
    const available = registry?.modules.filter((m) => !state.modules[m.id]) ?? []
    const choice = await p.ui.choose(
      "Cutz Manager",
      registry ? (available.length ? "" : "설치 가능한 모듈이 없습니다.") : "목록을 새로고침하세요.",
      ["목록 새로고침", ...available.map((m) => `${m.name} · ${m.version}`)]
    )
    if (choice < 0) return
    if (choice === 0) {
      registry = await refresh(p, true)
      state = currentState(p)
      continue
    }
    if (registry) await approveModule(p, state, registry, available[choice - 1])
    return
  }
}

export async function editSettings(p: ManagerServices, state: InstallState, item: ModuleInfo) {
  const ref = state.modules[item.id].current
  let old: Dictionary = {}
  try {
    old = readSettings(p, item.id, ref.settingsId)
  } catch {
    /* 기본값으로 복구한다. */
  }
  const values = await form(p, item.name, item.settingsFields, old)
  if (!values || !(await p.ui.confirm("설정 저장", item.name, "저장"))) return
  transaction(p, (tx) => {
    tx.expect(state.generation)
    const current = tx.state.modules[item.id].current
    const verified = metadata(p, current, item.id)
    current.settingsId = writeSettings(p, verified, values)
    tx.commit()
  })
}

export async function removeModule(p: ManagerServices, state: InstallState, id: string) {
  ensure(state.modules[id], "NOT_INSTALLED")
  const settings = await p.ui.choose("설정 처리", id, ["설정 유지", "설정 삭제"])
  if (settings < 0) return
  const secrets = await p.ui.choose("비밀 값 처리", id, ["비밀 값 유지", "비밀 값 삭제"])
  if (secrets < 0) return
  const detail = [id, settings ? "설정 삭제" : "설정 유지", secrets ? "비밀 값 삭제" : "비밀 값 유지"].join("\n")
  if (!(await p.ui.confirm("자동화 삭제", detail, "삭제", true))) return
  transaction(p, (tx) => {
    tx.expect(state.generation)
    tx.remove(id, !!settings, !!secrets)
  })
  await p.ui.show("삭제 완료", "단축어 앱의 자동화 탭에서 이 모듈을 호출하는 개인용 자동화도 정리하세요.")
}
