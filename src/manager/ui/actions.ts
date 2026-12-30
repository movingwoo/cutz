import type { Admin, ManagerExit } from "../../contracts/manager.ts"
import { MANAGER, moduleTarget, type Verified, type State } from "../../contracts/package.ts"
import { isId } from "../../packages/format.ts"
import { latest } from "../../packages/activate.ts"
import { expectState, prune, transaction } from "../../packages/state.ts"
import { installed, sameExecution, settings } from "../../packages/verify.ts"
import { confirm, show } from "../../sdk/ui/dialogs.ts"
import { catalog, checkManager, refresh } from "../catalog.ts"
import { receipt, deliver, confirmPending, forget, type Receipt } from "../shortcuts.ts"
import { approve, rollback, reinstall, removeModule } from "../installer.ts"
import { changes, update } from "../updater.ts"
import { logs, manageSecret, recoverModule } from "../recovery.ts"

export type Action = {
  label: string
  detail?: string
  children?: Action[]
  run?: () => Promise<ManagerExit | void>
}
export const done = { kind: "done" } as const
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
export function actions(admin: Admin): Action[] {
  const p = admin.platform
  const available = catalog(p)
  const shortcuts: Action[] = []
  const updates: Action[] = []
  const status: string[] = []
  const batch: (() => Promise<boolean>)[] = []
  const ids = new Set([
    ...available.keys(),
    ...p.storage.list("modules").filter(isId),
    ...p.storage
      .list("shortcuts")
      .map((f) => f.replace(/\.json$/, ""))
      .filter(isId),
  ])
  for (const id of ids) {
    const t = moduleTarget(id),
      candidate = available.get(id)
    const children: Action[] = []
    let state: State
    try {
      state = admin.change(() => transaction(p, t, (tx) => tx.state, true))
    } catch {
      shortcuts.push({
        label: (candidate?.descriptor.manifest.name ?? id) + " · 설치 상태 확인 필요",
        children: [command("복구", () => recoverModule(admin, id))],
      })
      continue
    }
    let active: Verified | undefined
    if (state.current) {
      try {
        active = installed(p, t, state.current)
        settings(p, t, state.current)
      } catch {
        active = undefined
      }
    }
    let r
    try {
      r = receipt(p, id)
    } catch {
      children.push(
        command("추가 기록 초기화", async () => {
          if (await confirm(id, "손상된 단축어 추가 기록을 지울까요?", "지우기", true))
            admin.change(() => p.storage.remove("shortcuts/" + id + ".json"))
        }),
      )
      r = {}
    }
    const entry = active ?? candidate
    const label = entry?.descriptor.manifest.name ?? id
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
      batch.push(apply)
      const run = async () => {
        await apply()
      }
      children.push({ label: "업데이트", run })
      updates.push({ label: label + " 업데이트", run })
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
      status.push(label + " · " + (active ? "정상" : "복구 필요"))
    }
    if (!children.length) continue
    const info = [entry?.descriptor.manifest.description, state.current?.version].filter(Boolean).join(" · ")
    const details = [info]
    if (!candidate && !state.current && (r.current || r.pending)) {
      details.push("연동하려면 단축어 목록을 새로고침하세요.")
    } else if (r.pending) {
      details.push(canLink ? "단축어 앱에 추가했다면 ‘연동하기’를 누르세요." : "추가한 뒤 ‘설치 확인’을 누르세요.")
    }
    shortcuts.push({
      label: label + " · " + shortcutStage(state, active, r),
      detail: details.filter(Boolean).join("\n"),
      children,
    })
  }
  let manager: Verified | undefined
  try {
    manager = latest(p, MANAGER)
  } catch {
    status.push("Manager 갱신 기록 확인 필요")
  }
  if (
    manager &&
    admin.session.current &&
    !sameExecution(manager.descriptor, installed(p, MANAGER, admin.session.current).descriptor)
  ) {
    const candidate = manager
    updates.push({
      label: "Manager 업데이트",
      async run() {
        return (await approve(admin, admin.session, candidate)) ? done : undefined
      },
    })
  }
  // 여러 항목을 선택해도 각각의 권한과 설정을 확인한다. Manager는 현재 실행을 끝내기 직전에 바꾼다.
  if (updates.length > 1) {
    const self = updates.length > batch.length ? updates[updates.length - 1] : undefined
    updates.unshift({
      label: "모두 업데이트",
      async run() {
        for (const apply of batch) if (!(await apply())) return undefined
        return self?.run?.()
      },
    })
  }
  const check = command("업데이트 확인", async () => {
    const commit = await refresh(admin)
    await checkManager(admin, commit)
    await show("업데이트 확인", "승인한 항목만 설치됩니다.")
  })
  return [
    {
      label: "단축어",
      detail: shortcuts.length ? undefined : "목록이 비어 있습니다.",
      children: [command("목록 새로고침", () => refresh(admin)), ...shortcuts],
    },
    { label: "업데이트", children: [check, ...updates] },
    {
      label: "설정",
      children: [
        command("설치 상태 점검", async () => {
          for (const id of ids) {
            try {
              admin.change(() => prune(p, moduleTarget(id)))
            } catch {
              /* 손상본은 보존한다. */
            }
          }
          await show("설치 상태 점검", ["Manager " + admin.session.current?.version, ...status].join("\n"))
        }),
        command("실행 기록", () => logs(admin)),
        {
          label: "Manager 복구",
          async run() {
            return (await admin.recover()) ? done : undefined
          },
        },
      ],
    },
  ]
}
