import type { ManagerServices, Registry, InstallState } from "../../core/contracts.ts"
import { catalog, refresh, refreshModules } from "../../core/catalog.ts"
import { describe, ensure } from "../../core/errors.ts"
import { managerUpdate, metadata, moduleUpdate } from "../../core/registry.ts"
import { currentState } from "../../core/state.ts"
import { compare, isId, record } from "../../core/validation.ts"
import { shortcutList, usesTemplate } from "../../core/shortcut-list.ts"
import { approveModule, editSettings, removeModule } from "../installer.ts"
import { basicCommand } from "../../platform/basic.ts"
import { reinstall, restoreModule } from "../recovery.ts"
import { cancelPending, confirmInstall, deliver, forget, openShortcut, syncInventory } from "../shortcuts.ts"
import { updateManager, updates } from "../updater.ts"
import { showInspection, manual, menu } from "./menu.ts"
import { page } from "./page.ts"

function model(p: ManagerServices, state: InstallState, registry?: Registry) {
  const files = shortcutList(registry)
  const ids = new Set([
    ...files.map((s) => s.id),
    ...(registry?.modules ?? []).map((m) => m.id),
    ...Object.keys(state.modules),
  ])
  const items = [...ids].map((id) => {
    const file = files.find((s) => s.id === id)
    const module = registry?.modules.find((m) => m.id === id)
    const local = state.modules[id]
    const status = state.shortcuts?.[id]
    const installed = local?.current
    let settings = false
    if (installed) {
      try {
        settings = Boolean(metadata(p, installed, id).settingsFields?.length)
      } catch {
        /* 손상된 모듈도 복구와 삭제를 위한 카드에 표시한다. */
      }
    }
    return {
      id,
      name: file?.name ?? module?.name ?? id,
      description: file?.description ?? module?.description ?? "설치된 모듈의 목록을 확인하세요.",
      kind: file?.kind ?? "module",
      template: !!file && usesTemplate(file),
      preconfigured: !!file?.preconfigured,
      battery: module?.launch === "battery-notification",
      version: module?.version ?? file?.version ?? installed?.version,
      fileVersion: file?.version,
      changes: file?.changes,
      cloud: !!file?.iCloudURL,
      linked: installed?.version,
      available: module?.version,
      restore: local?.previous?.version,
      current: status?.current?.version,
      previous: status?.previous?.version,
      pending: status?.pending?.version,
      found: status?.found,
      settings,
      moduleUpdate: !!(registry && installed && module && moduleUpdate(p, registry, module, installed)),
      fileUpdate: !!(status?.current && file && (compare(file.version, status.current.version) > 0 ||
        (registry?.coreTemplate && usesTemplate(file) && file.sha256 !== status.current.sha256))),
    }
  })
  return {
    version: p.loadedManager.version,
    update:
      registry && managerUpdate(p, registry, p.loadedManager)
        ? registry.devUpdate ? registry.manager.sha256.slice(0, 8) : registry.manager.version
        : undefined,
    githubUpdates: !!(p.source.devUpdates || p.source.modules),
    origin: p.origin,
    dev: !!p.importReleases,
    moduleImport: !!p.importModules,
    moduleFeed: !!registry?.moduleFeed,
    unavailable: !registry,
    items,
  }
}

export async function perform(p: ManagerServices, generation: number, command: unknown) {
  ensure(record(command) && typeof command.action === "string", "INVALID_INPUT")
  const { action, id } = command
  const state = currentState(p)
  ensure(state.generation === generation, "BUSY")
  switch (action) {
    case "refreshModules":
      await refreshModules(p)
      return
    case "refresh":
      await refresh(p, true)
      return
    case "sync":
      await syncInventory(p, state)
      return
    case "updates":
      return await updates(p)
    case "managerUpdate": {
      const list = catalog(p, state)
      ensure(list)
      return await updateManager(p, list, generation)
    }
    case "inspect":
      await showInspection(p)
      return
    case "recover":
      return (await p.recoverManager()) === "restart"
    case "import":
      if (await p.importReleases?.()) await refresh(p)
      return
    case "importModules":
      ensure(p.importModules, "INVALID_INPUT")
      await p.importModules()
      return
  }
  ensure(isId(id), "INVALID_INPUT")
  const local = state.modules[id]?.current
  if (action === "remove" && local) return await removeModule(p, state, id)
  if (action === "reinstall" && local) return await reinstall(p, state, id)
  if (action === "restore" && local) return await restoreModule(p, state, id)
  if (action === "settings" && local) return await editSettings(p, state, metadata(p, local, id))
  if (action === "manual" && local) return await manual(p, state, metadata(p, local, id))
  const registry = catalog(p, state)
  const file = shortcutList(registry).find((s) => s.id === id)
  const item = registry?.modules.find((m) => m.id === id)
  if (action === "module" && registry && item) {
    const status = state.shortcuts?.[id]
    if (file && usesTemplate(file) && !local)
      ensure(
        status?.found || (status?.current && status.found !== false),
        "NOT_INSTALLED",
        "Apple 단축어를 먼저 추가하고 확인하세요."
      )
    return await approveModule(p, state, registry, item)
  }
  ensure(file && registry, "INVALID_INPUT")
  switch (action) {
    case "copyID":
      ensure(usesTemplate(file) && !file.preconfigured && p.shortcuts, "INVALID_INPUT")
      p.shortcuts.copyModuleID(file.id)
      await p.ui.show(
        "모듈 ID 복사 완료",
        `${file.id}\n\n가져오기 질문에 붙여넣고 단축어 이름을 ‘${file.name}’으로 지정하세요.`
      )
      return
    case "get": {
      if (file.kind === "linked" && !usesTemplate(file) && !local) {
        ensure(item)
        await approveModule(p, state, registry, item)
        const after = currentState(p)
        if (!after.modules[id]) return
        ensure(after.generation === generation + 1 && after.latestVerified?.revision === registry.revision, "BUSY")
        await deliver(p, after.generation, id)
      } else await deliver(p, generation, id)
      return
    }
    case "previous":
      return await deliver(p, generation, id, true)
    case "confirm": {
      const confirmed = await confirmInstall(p, state, id)
      if (!confirmed || !usesTemplate(file) || local) return
      const after = currentState(p)
      ensure(
        item && after.generation === generation + 1 && after.latestVerified?.revision === registry.revision,
        "BUSY"
      )
      return await approveModule(p, after, registry, item)
    }
    case "cancelPending":
      return await cancelPending(p, state, file)
    case "forget":
      return await forget(p, state, file)
    case "run":
    case "edit":
      if (action === "run") {
        ensure(file.kind === "standalone" || file.kind === "linked")
        if (
          !(await p.ui.confirm(
            "단축어 실행",
            `단축어 앱에서 ‘${file.name}’을 실행합니다. 같은 이름의 다른 단축어가 없는지 확인하세요.`,
            "실행"
          ))
        )
          return
      }
      openShortcut(p, state, id, action === "edit")
      return
    default:
      ensure(false, "INVALID_INPUT")
  }
}

export async function dashboard(services: ManagerServices) {
  if (!services.shortcuts) return menu(services)
  let panel
  try {
    panel = await services.shortcuts.present(page)
  } catch {
    return menu(services)
  }
  const p = { ...services, ui: panel.ui }
  while (!panel.closed) {
    const state = currentState(p)
    let registry
    try {
      registry = catalog(p, state)
    } catch {
      /* 최신 목록을 가져오거나 Manager를 복구할 수 있다. */
    }
    const command = await panel.next(model(p, state, registry), basicCommand)
    if (command == null || panel.closed) return
    try {
      if (await perform(p, state.generation, command)) {
        await panel.finish("Manager가 변경됐습니다. 이 화면을 닫고 다시 실행하세요.")
        return
      }
    } catch (error) {
      if (!panel.closed) await p.ui.show("작업을 완료하지 못했습니다", describe(error))
    }
  }
}
