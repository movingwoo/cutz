import { previewState } from "../preview.ts"
import type { Admin, ManagerExit } from "../../contracts/manager.ts"
import { MANAGER, moduleTarget, type Verified, type State, type Descriptor } from "../../contracts/package.ts"
import { isId } from "../../packages/format.ts"
import { latest, repairCandidate } from "../../packages/activate.ts"
import { expectState, transaction } from "../../packages/state.ts"
import { installed, sameExecution, settings } from "../../packages/verify.ts"
import { confirm, show } from "../../sdk/ui/dialogs.ts"
import { receipt, deliver, confirmPending, forget, type Receipt } from "../shortcuts.ts"
import { approve, rollback, reinstall, removeModule } from "../installer.ts"
import { changes, update } from "../updater.ts"
import { logs, manageSecret, recoverModule } from "../recovery.ts"

export type Action = {
  label: string
  title?: string
  detail?: string
  children?: Action[]
  pinned?: number
  open?: () => Action | undefined
  run?: () => Promise<ManagerExit | void>
}
export const done = { kind: "done" } as const
export const listName = (name: string) => name.replace(/^Cutz /, "")

// 목록에서만 접두어를 생략하고 상세 화면에는 단축어 앱의 이름을 그대로 보여 준다.
function shortcutMenu(title: string, children: Action[], detail?: string): Action {
  return { label: listName(title), title, children, detail }
}

function command(label: string, fn: () => Promise<unknown>): Action {
  return {
    label,
    async run() {
      await fn()
    },
  }
}
function shortcutStage(state: State, active: Verified | undefined, r: Receipt) {
  if (active) return "연동"
  if (state.current) return "복구 필요"
  return r.pending || r.current ? "설치" : "미설치"
}

export type Update = {
  id: string
  name: string
  detail: string
  apply: () => Promise<boolean>
}
export type Item = {
  id: string
  name: string
  description: string
  stage: "미설치" | "설치" | "연동" | "복구 필요"
  shortcut?: Action
  update?: Update
  incomplete: boolean
  status?: string
}

function versionChange(before: Descriptor, after: Descriptor) {
  const current = before.manifest.version
  const next = after.manifest.version
  return current === next ? next : current + " → " + next
}

export function moduleItem(
  admin: Admin, id: string, candidate?: Verified, local = true, view: "단축어" | "업데이트" | "상세" = "상세",
): Item {
  const p = admin.platform
  const t = moduleTarget(id)
  let incomplete = false
  let updateItem: Update | undefined
  const children: Action[] = []
  let state: State
  try {
    if (!local) state = { generation: 0 }
    else if (view === "상세") state = admin.change(() => transaction(p, t, (tx) => tx.state, true))
    else state = previewState(p, t)
  } catch {
    const name = candidate?.descriptor.manifest.name ?? id
    return {
      id, name, stage: "복구 필요", description: "설치 상태 확인 필요", incomplete: true,
      shortcut: shortcutMenu(name + " · 설치 상태 확인 필요", [command("복구", () => recoverModule(admin, id))]),
      status: name + " · 설치 상태 확인 필요",
    }
  }
  let active: Verified | undefined
  if (state.current) {
    try {
      const matches = state.current.descriptorHash === candidate?.hash
      if (view === "상세" || (view === "업데이트" && candidate && !matches)) {
        active = installed(p, t, state.current)
        settings(p, t, state.current)
      } else {
        // 같은 설치본의 표시는 서명된 목록으로 충분하다. 복원본은 당시 설명만 확인한다.
        active = matches ? candidate : repairCandidate(p, t, state.current)
      }
    } catch {
      active = undefined
      incomplete = true
    }
  }
  let r
  try {
    r = local ? receipt(p, id) : {}
  } catch {
    incomplete = true
    children.push(
      command("추가 기록 초기화", async () => {
        if (await confirm(id, "손상된 단축어 추가 기록을 지울까요?", "지우기", true))
          admin.change(() => p.storage.remove("shortcuts/" + id + ".json"))
      }),
    )
    r = {}
  }
  if (!candidate && (state.current || r.current)) incomplete = true
  const entry = active ?? candidate
  const label = entry?.descriptor.manifest.name ?? id
  const stage = shortcutStage(state, active, r)
  const description = entry?.descriptor.manifest.description ?? ""
  if (view === "단축어") {
    const visible = candidate || state.current || r.current || r.pending || incomplete
    return {
      id, name: label, stage, description, incomplete,
      shortcut: visible ? shortcutMenu(label + " · " + stage, []) : undefined,
    }
  }
  const change = changes(active, r, candidate)
  const install = async () => {
    if (candidate) await approve(admin, state, candidate)
  }
  if (active) {
    const open = (kind: "interactive" | "settings"): Action => ({
      label: kind === "interactive" ? "실행" : "설정 변경",
      async run() {
        admin.change(() => transaction(p, t, (tx) => expectState(tx.state, state)))
        return { kind, id }
      },
    })
    children.push(open("interactive"))
    if (active.descriptor.hasSettings) children.push(open("settings"))
    for (const permission of active.descriptor.manifest.permissions) {
      if (permission.startsWith("secret:"))
        children.push(
          command("비밀값 · " + permission.slice(7), () => manageSecret(admin, id, state, permission.slice(7))),
        )
    }
  }
  if (candidate && (change.module || change.shortcut)) {
    const apply = () => update(admin, state, candidate, change)
    const details = []
    if (change.module && active) details.push(versionChange(active.descriptor, candidate.descriptor))
    if (change.shortcut) details.push("단축어 " + r.current!.version + " → " + candidate.descriptor.shortcut!.version)
    updateItem = { id, name: label, detail: details.join(" · "), apply }
    children.push(command("업데이트", apply))
  }
  const canLink = !state.current && !!candidate
  if (r.pending) {
    children.push(
      command(canLink ? "연동하기" : "설치 확인", async () => {
        if ((await confirmPending(admin, id)) && canLink) await install()
      }),
    )
  } else if (!r.current && candidate?.descriptor.shortcut) {
    children.push(
      command("받기", () => deliver(admin, candidate)),
      command("기존 단축어 사용", () => deliver(admin, candidate, true)),
    )
  }
  if (canLink && !r.pending) children.push(command(r.current ? "연동하기" : "단축어 없이 연동", install))
  if (r.current || r.pending) children.push(command("추가 기록 지우기", () => forget(admin, id)))
  if (state.previous) children.push(command("이전 버전 복원", () => rollback(admin, id, state)))
  if (state.current) {
    children.push(command("재설치", () => reinstall(admin, id, state, candidate)))
    if (!active && candidate && candidate.hash !== state.current.descriptorHash)
      children.push(command("최신 버전 설치", install))
    children.push(command("삭제", () => removeModule(admin, id, state)))
  }
  const info = [entry?.descriptor.manifest.description, state.current?.version].filter(Boolean).join(" · ")
  const details = [info]
  if (!candidate && !state.current && (r.current || r.pending)) {
    details.push("연동하려면 단축어 목록을 새로고침하세요.")
  } else if (r.pending) {
    details.push(canLink ? "단축어 앱에 추가했다면 ‘연동하기’를 누르세요." : "추가한 뒤 ‘설치 확인’을 누르세요.")
  }
  return {
    id, name: label, stage, incomplete,
    description,
    status: state.current ? label + " · " + (active ? "정상" : "복구 필요") : undefined,
    shortcut: children.length
      ? shortcutMenu(label + " · " + stage, children, details.filter(Boolean).join("\n"))
      : undefined,
    update: updateItem,
  }
}

export function managerUpdate(admin: Admin): Update | undefined {
  const p = admin.platform
  const candidate = latest(p, MANAGER)
  if (!candidate || !admin.session.current || candidate.hash === admin.session.current.descriptorHash) return
  const before = installed(p, MANAGER, admin.session.current).descriptor
  if (sameExecution(candidate.descriptor, before)) return
  return {
    id: MANAGER.id,
    name: candidate.descriptor.manifest.name,
    detail: versionChange(before, candidate.descriptor),
    apply: () => approve(admin, admin.session, candidate),
  }
}

export function settingsMenu(admin: Admin, inspect: () => string[]): Action {
  return {
    label: "설정",
    children: [
      command("설치 상태 점검", async () => {
        await show("설치 상태 점검", ["Manager " + admin.session.current?.version, ...inspect()].join("\n"))
      }),
      command("실행 기록", () => logs(admin)),
      {
        label: "Manager 복구",
        async run() {
          return (await admin.recover()) ? done : undefined
        },
      },
    ],
  }
}
