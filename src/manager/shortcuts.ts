import type {
  InstallState,
  ManagerServices,
  Registry,
  ShortcutFile,
  ShortcutInfo,
  ShortcutReceipt,
} from "../core/contracts.ts"
import { verifyFile } from "../core/crypto.ts"
import { ensure } from "../core/errors.ts"
import { catalog } from "../core/catalog.ts"
import { registryForRef } from "../core/registry.ts"
import { transaction } from "../core/state.ts"
import { validCloudLink } from "../core/validation.ts"
import { shortcutList, usesTemplate } from "../core/shortcut-list.ts"

function selected(p: ManagerServices, state: InstallState, id: string, ref?: ShortcutFile) {
  const registry = ref ? registryForRef(p, id, ref) : catalog(p, state)
  const file = shortcutList(registry).find((s) => s.id === id)
  ensure(registry && file, "VERIFY_FAILED", "서명된 목록에서 단축어를 찾을 수 없습니다.")
  if (ref) ensure(file.sha256 === ref.sha256 && file.version === ref.version)
  const moduleRef = ref ? ref.moduleRef : registry.moduleFeed ? state.moduleIndex?.[id]?.sha256 : undefined
  return { file, registry, moduleRef }
}

function reference(file: ShortcutInfo, registry: Registry, moduleRef?: string): ShortcutFile {
  return { version: file.version, revision: registry.revision, sha256: file.sha256, ...(moduleRef ? { moduleRef } : {}) }
}

function receipt(state: InstallState, id: string): ShortcutReceipt {
  const statuses = (state.shortcuts ??= Object.create(null))
  return (statuses[id] ??= {})
}

// 사용자가 파일을 받거나 링크를 열었다는 사실만으로는 단축어 앱에 추가됐는지 알 수 없다.
export async function deliver(p: ManagerServices, generation: number, id: string) {
  const native = p.shortcuts
  ensure(native)
  const { registry, file, moduleRef } = transaction(p, (tx) => {
    tx.expect(generation)
    ensure(!tx.state.shortcuts?.[id]?.pending, "INVALID_INPUT", "단축어 앱에서 추가를 마치고 ‘추가 확인’을 누르세요.")
    return selected(p, tx.state, id)
  })
  const link = file.iCloudURL
  const template = usesTemplate(file) && !file.preconfigured
  const destination = link
    ? "iCloud에서 단축어 동작을 검토하고 추가하세요."
    : "파일 앱에 저장하고 저장한 .shortcut 파일을 탭해 단축어 추가를 누르세요."
  // 전용 링크는 ‘받기’로 바로 연다. 단축어 추가와 JS 설치는 각각 확인한다.
  if (!file.preconfigured) {
    const replacement = template && registry.coreTemplate
      ? "\n이 파일은 Cutz Core를 엽니다. 같은 모듈의 기존 단축어가 Cutz Test를 열면 새 파일로 교체하세요."
      : ""
    const detail = template
      ? `${destination}\n\n가져오기 질문에 복사한 ID ‘${id}’를 붙여넣으세요. 이름은 ‘${file.name}’으로 지정하세요.${replacement} 다른 모듈을 덮어쓰지 마세요.`
      : destination
    const title = file.name + " · " + file.version
    const action = link ? "iCloud 열기" : "파일 저장"
    if (!(await p.ui.confirm(title, file.changes + "\n\n" + detail, template ? action + " · ID 복사" : action)))
      return
  }
  transaction(p, (tx) => tx.expect(generation))
  if (link) {
    ensure(validCloudLink(link))
    if (template) native.copyModuleID(id)
    native.open(link)
  } else {
    const data = await p.source.readAsset(registry.tag, file.asset, file.sha256)
    verifyFile(data, file)
    transaction(p, (tx) => tx.expect(generation))
    if (!(await native.save(file.name + ".shortcut", data))) return
    if (template) native.copyModuleID(id)
  }
  transaction(p, (tx) => {
    tx.expect(generation)
    receipt(tx.state, id).pending = reference(file, registry, moduleRef)
    tx.commit()
  })
  if (!link)
    await p.ui.show(
      "파일 저장 완료",
      (template
        ? `① 파일 앱에서 ‘${file.name}.shortcut’을 여세요.\n② 가져오기 질문에 ${id}를 붙여넣으세요.\n③ ‘${file.name}’ 이름으로 추가하세요.`
        : destination) + "\n추가 후 여기서 ‘추가 확인’을 누르세요."
    )
  return true
}

export async function confirmInstall(p: ManagerServices, state: InstallState, id: string) {
  const pending = state.shortcuts?.[id]?.pending
  ensure(pending || !state.shortcuts?.[id]?.current, "INVALID_INPUT")
  const { file, registry, moduleRef } = selected(p, state, id, pending)
  const question = file.preconfigured
    ? `단축어 앱에 ‘${file.name}’을 추가했나요?`
    : `단축어 앱에 ‘${file.name}’을 추가하고 ID를 ‘${id}’로 지정했나요?`
  if (
    !(await p.ui.confirm(
      pending ? "단축어 추가 확인" : "기존 단축어 연결",
      usesTemplate(file)
        ? question + (state.modules[id] ? "" : "\n확인 후 모듈을 설치할 수 있습니다.")
        : `단축어 앱에 ‘${file.name}’ ${file.version}을 추가했나요?\n이 버전을 기기에 기록합니다.`,
      pending ? "확인" : "연결"
    ))
  )
    return false
  transaction(p, (tx) => {
    tx.expect(state.generation)
    const status = receipt(tx.state, id)
    if (status.current && (status.current.sha256 !== file.sha256 || status.current.version !== file.version || file.preconfigured))
      status.previous = status.current
    status.current = reference(file, registry, moduleRef)
    delete status.pending
    delete status.found
    tx.commit()
  })
  return true
}

export async function cancelPending(p: ManagerServices, state: InstallState, file: ShortcutInfo) {
  ensure(state.shortcuts?.[file.id]?.pending, "INVALID_INPUT")
  if (
    !(await p.ui.confirm(
      "추가 대기 취소",
      `‘${file.name}’의 대기 기록만 지웁니다. 이전에 확인한 버전과 저장한 파일은 유지합니다.`,
      "대기 취소"
    ))
  )
    return
  transaction(p, (tx) => {
    tx.expect(state.generation)
    const status = receipt(tx.state, file.id)
    delete status.pending
    if (Object.keys(status).length === 0) delete tx.state.shortcuts![file.id]
    tx.commit()
  })
}

export async function forget(p: ManagerServices, state: InstallState, file: ShortcutInfo) {
  if (
    !(await p.ui.confirm(
      "추가 상태 초기화",
      `‘${file.name}’의 추가 확인과 대기 상태, 이전 파일 정보를 지웁니다. Apple 단축어와 설치된 모듈, 설정은 유지됩니다.`,
      "초기화",
      true
    ))
  )
    return
  transaction(p, (tx) => {
    tx.expect(state.generation)
    if (tx.state.shortcuts) delete tx.state.shortcuts[file.id]
    tx.commit()
  })
}

export async function syncInventory(p: ManagerServices, state: InstallState) {
  const registry = catalog(p, state)
  const helper = registry?.shortcuts?.find((s) => s.kind === "helper")
  ensure(helper && registry?.shortcuts && p.shortcuts)
  if (
    !(await p.ui.confirm(
      "단축어 이름 확인",
      `‘${helper.name}’을 실행해 이 기기의 단축어 이름을 확인합니다. 이름이 같아도 버전과 실제 내용은 확인할 수 없습니다. 서버로 보내지 않습니다.`,
      "확인"
    ))
  )
    return
  const entries = shortcutList(registry)
  const names = new Set(
    await p.shortcuts.inventory(
      helper.name,
      entries.map((s) => s.name)
    )
  )
  ensure(
    names.has(helper.name),
    "VERIFY_FAILED",
    "목록 확인 단축어의 이름과 권한을 확인하세요. 기존 기록을 유지합니다."
  )
  let count = 0
  transaction(p, (tx) => {
    tx.expect(state.generation)
    for (const file of entries) {
      const found = names.has(file.name)
      if (found) count++
      if (found || tx.state.shortcuts?.[file.id]) receipt(tx.state, file.id).found = found
    }
    tx.commit()
  })
  await p.ui.show(
    "이름 확인 완료",
    `Cutz 단축어 ${count}개의 이름을 찾았습니다. 버전은 추가할 때 직접 확인하세요.`
  )
}

export function openShortcut(p: ManagerServices, state: InstallState, id: string) {
  const { file } = selected(p, state, id)
  ensure(p.shortcuts)
  p.shortcuts.open("shortcuts://run-shortcut?name=" + encodeURIComponent(file.name))
}
