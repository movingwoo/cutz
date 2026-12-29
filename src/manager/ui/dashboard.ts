import type { ManagerServices, Registry, InstallState } from "../../core/contracts.ts"
import { catalog, refresh, refreshModules } from "../../core/catalog.ts"
import { describe, ensure } from "../../core/errors.ts"
import { managerUpdate, metadata } from "../../core/registry.ts"
import { currentState } from "../../core/state.ts"
import { isId, record } from "../../core/validation.ts"
import { shortcutList, usesTemplate } from "../../core/shortcut-list.ts"
import { approveModule, editSettings, removeModule } from "../installer.ts"
import { basicCommand } from "../../platform/basic.ts"
import { reinstall, restoreModule } from "../recovery.ts"
import { cancelPending, confirmInstall, deliver, forget, openShortcut, syncInventory } from "../shortcuts.ts"
import { itemUpdates, updateItem, updateManager, updates } from "../updater.ts"
import { showInspection, manual, menu } from "./menu.ts"
import { page } from "./page.ts"

function model(p: ManagerServices, state: InstallState, registry?: Registry) {
  const files = shortcutList(registry)
  const changes = registry && itemUpdates(p, state, registry)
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
      linked: installed?.version,
      available: module?.version,
      restore: local?.previous?.version,
      current: status?.current?.version,
      pending: status?.pending?.version,
      found: status?.found,
      settings,
      moduleUpdate: !!changes?.get(id)?.module,
      fileUpdate: !!changes?.get(id)?.file,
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
  // 이전 기본 메뉴에서 보낸 실행 요청도 설치된 모듈 ID로 직접 처리한다.
  if ((action === "manual" || action === "run") && local) return await manual(p, state, metadata(p, local, id))
  const registry = catalog(p, state)
  const file = shortcutList(registry).find((s) => s.id === id)
  const item = registry?.modules.find((m) => m.id === id)
  if (action === "update" && registry) {
    const change = itemUpdates(p, state, registry).get(id)
    ensure(change, "INVALID_INPUT")
    await updateItem(p, state, registry, change)
    return
  }
  if (action === "module" && registry && item && !local) {
    const status = state.shortcuts?.[id]
    if (file && usesTemplate(file))
      ensure(
        status?.found || (status?.current && status.found !== false),
        "NOT_INSTALLED",
        "Apple 단축어를 먼저 추가하고 확인하세요."
      )
    await approveModule(p, state, registry, item)
    return
  }
  ensure(file && registry, "INVALID_INPUT")
  switch (action) {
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
    case "confirm": {
      const confirmed = await confirmInstall(p, state, id)
      if (!confirmed || !usesTemplate(file) || local) return
      const after = currentState(p)
      ensure(
        item && after.generation === generation + 1 && after.latestVerified?.revision === registry.revision,
        "BUSY"
      )
      await approveModule(p, after, registry, item)
      return
    }
    case "cancelPending":
      return await cancelPending(p, state, file)
    case "forget":
      return await forget(p, state, file)
    case "run":
      ensure(file.kind === "standalone")
      if (await p.ui.confirm(
        "단축어 실행",
        `단축어 앱에서 ‘${file.name}’을 실행합니다. 같은 이름의 다른 단축어가 없는지 확인하세요.`,
        "실행"
      )) openShortcut(p, state, id)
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
