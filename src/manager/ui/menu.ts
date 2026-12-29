import type { Dictionary, InstallState, ManagerServices, ModuleInfo } from "../../core/contracts.ts"
import { catalog, refresh } from "../../core/catalog.ts"
import { describe } from "../../core/errors.ts"
import { checkFile, metadata, registryForRef } from "../../core/registry.ts"
import { installedSettings } from "../../core/settings.ts"
import { currentState, prune, transaction } from "../../core/state.ts"
import { compatible } from "../../core/validation.ts"
import { discover, editSettings, removeModule } from "../installer.ts"
import { clearHistory, history } from "../logs.ts"
import { reinstall, restoreModule } from "../recovery.ts"
import { runModule } from "../runner.ts"
import { updates } from "../updater.ts"
import { form } from "./forms.ts"
import { shortcutList } from "../../core/shortcut-list.ts"

export async function manual(p: ManagerServices, state: InstallState, item: ModuleInfo) {
  let input: Dictionary = {}
  if (item.input === "text") {
    const text = await p.ui.multiline(item.name)
    if (text === undefined) return
    input = { text }
  } else if (item.input === "dictionary") {
    const values = await form(p, item.name, item.inputFields)
    if (!values) return
    input = values
  }
  const result = await runModule({ kind: "run", id: item.id, source: "dictionary", input }, p, state.generation)
  if (!result.ok) return p.ui.show(result.error.code, result.error.message)
  const output = result.data
  const message =
    typeof output.text === "string"
      ? output.text
      : typeof output.message === "string"
        ? output.message
        : JSON.stringify(output, null, 2)
  await p.ui.show(item.name, message)
}

async function mine(p: ManagerServices) {
  const state = currentState(p)
  const installed = Object.entries(state.modules).map(([id, history]) => {
    let item: ModuleInfo | undefined
    try {
      item = metadata(p, history.current, id)
    } catch {
      /* 손상된 항목도 복구와 삭제가 가능하다. */
    }
    return { id, item, history }
  })
  if (!installed.length) return p.ui.show("내 자동화", "자동화 찾기에서 모듈을 설치하세요.")
  const choice = await p.ui.choose(
    "내 자동화",
    "설치한 모듈을 선택하세요.",
    installed.map((m) => `${m.item?.name ?? m.id} · ${m.history.current.version}`)
  )
  if (choice < 0) return
  const { id, item, history } = installed[choice]
  const options: Array<[string, () => Promise<void>]> = []
  if (item) {
    options.push(["실행", () => manual(p, state, item)])
    if (item.settingsFields?.length) options.push(["설정", () => editSettings(p, state, item)])
  }
  if (history.previous)
    options.push([`이전 버전 복원 · ${history.previous.version}`, () => restoreModule(p, state, id)])
  options.push(["재설치", () => reinstall(p, state, id)], ["삭제", () => removeModule(p, state, id)])
  const index = await p.ui.choose(
    item?.name ?? id,
    item?.description ?? "설치 목록을 검증할 수 없습니다.",
    options.map(([label]) => label)
  )
  if (index >= 0) await options[index][1]()
}

async function showHistory(p: ManagerServices) {
  const entries = history(p)
  if (!entries.length) return p.ui.show("실행 기록", "실행 기록이 없습니다.")
  for (let i = 0; i < entries.length; i += 10) {
    const lines = entries
      .slice(i, i + 10)
      .map(
        (e) => `${new Date(e.time).toLocaleString()}\n${e.id} · ${e.version ?? "-"} · ${e.ok ? "성공" : e.code}`
      )
    const text = lines.join("\n\n")
    if (i + 10 >= entries.length) return p.ui.show("실행 기록", text)
    if (!(await p.ui.confirm("실행 기록", text, "이전 기록"))) return
  }
}

export function inspect(p: ManagerServices) {
  return transaction(p, ({ state }) => {
    checkFile(p, p.loadedManager)
    const manager = metadata(p, p.loadedManager)
    const lines = [`Manager ${manager.version} · 정상`, `목록 번호  ${state.latestVerified?.revision ?? "-"}`]
    for (const [id, { current }] of Object.entries(state.modules)) {
      try {
        const mod = metadata(p, current, id)
        compatible(manager, mod)
        checkFile(p, current, id)
        installedSettings(p, mod, current)
        lines.push(`${mod.name} ${mod.version} · 정상`)
      } catch (error) {
        lines.push(`${id} · ${describe(error)}`)
      }
    }
    for (const [id, status] of Object.entries(state.shortcuts ?? {})) {
      const ref = status.pending ?? status.current
      try {
        const file = shortcutList(ref ? registryForRef(p, id, ref) : catalog(p, state)).find(
          (s) => s.id === id
        )
        if (!file || (ref && (ref.sha256 !== file.sha256 || ref.version !== file.version))) {
          lines.push(id + " · 추가 기록 확인 필요")
          continue
        }
        const recorded = status.current ? " · 추가 확인 " + status.current.version : ""
        const pending = status.pending ? " · 대기 " + status.pending.version : ""
        const found = status.found === undefined ? "" : status.found ? " · 이름 일치" : " · 이름 미확인"
        lines.push(file.name + " 단축어" + recorded + pending + found)
      } catch {
        lines.push(id + " · 서명된 단축어 목록 확인 필요")
      }
    }
    return lines.join("\n")
  })
}

async function settings(p: ManagerServices) {
  const labels = ["설치 상태 점검", "Manager 복구", "기록 삭제", "단축어 교체 안내"]
  if (p.importReleases) labels.push("개발 파일 가져오기")
  const choice = await p.ui.choose("설정 및 복구", `${p.origin}\nManager ${p.loadedManager.version}`, labels)
  if (choice === 0) {
    await p.ui.show(labels[0], inspect(p))
    prune(p)
  } else if (choice === 1) {
    if ((await p.recoverManager()) === "restart") {
      await p.ui.show("복구 완료", "Cutz를 다시 실행하세요.")
      return true
    }
  } else if (choice === 2) {
    if (await p.ui.confirm("기록 삭제", "이 기기의 실행 기록을 모두 지울까요?", "삭제", true)) clearHistory(p)
  } else if (choice === 3) {
    await p.ui.show(
      labels[3],
      `${p.origin}\nREADME의 시작 코드를 Scriptable에 저장하세요. 실행 동작이 바뀌었다면 Cutz Manager.shortcut도 다시 추가하세요.`
    )
  } else if (choice === 4 && (await p.importReleases?.())) {
    const data = await refresh(p)
    await p.ui.show("가져오기 완료", `${data.tag} 목록을 사용합니다. 업데이트에서 설치할 항목을 선택하세요.`)
  }
  return false
}

export async function menu(p: ManagerServices) {
  while (true) {
    const choice = await p.ui.choose("Cutz", `Manager ${p.loadedManager.version}`, [
      "내 자동화",
      "자동화 찾기",
      "업데이트",
      "실행 기록",
      "설정 및 복구",
    ])
    if (choice < 0) return
    try {
      switch (choice) {
        case 0:
          await mine(p)
          break
        case 1:
          await discover(p)
          break
        case 2:
          if (await updates(p)) return
          break
        case 3:
          await showHistory(p)
          break
        case 4:
          if (await settings(p)) return
          break
      }
    } catch (error) {
      await p.ui.show("작업을 완료하지 못했습니다", describe(error))
    }
  }
}
