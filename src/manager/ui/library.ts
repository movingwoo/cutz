import type { Admin, ManagerExit } from "../../contracts/manager.ts"
import { MANAGER, moduleTarget, type Platform } from "../../contracts/package.ts"
import { messages } from "../../packages/errors.ts"
import { isId } from "../../packages/format.ts"
import { prune } from "../../packages/state.ts"
import { catalog, checkManager, latestModule, refresh, type Catalog } from "../catalog.ts"
import type { Listing } from "../listing.ts"
import { done, managerUpdate, moduleItem, type Item, type Update } from "./actions.ts"

export type Section = "단축어" | "업데이트"
export const hint = "최신 업데이트 목록을 불러옵니다."
export const warning = "일부 항목의 설치 상태를 확인할 수 없습니다."
export const failed = "최신 업데이트 목록을 불러오지 못했습니다. 잠시 후 다시 시도하세요."
export const current = "최신 버전입니다."

const pageSize = 40
export function page<T>(items: T[], offset: number) {
  const last = Math.max(0, Math.ceil(items.length / pageSize) - 1) * pageSize
  const start = Math.min(offset, last)
  const end = Math.min(start + pageSize, items.length)
  return {
    rows: items.slice(start, end),
    start,
    previous: start > 0 ? start - pageSize : undefined,
    next: end < items.length ? end : undefined,
    range: last ? `${start + 1}–${end} / ${items.length}개` : "",
  }
}

function localIds(p: Platform) {
  const ids = new Set(p.storage.list("shortcuts").map(f => f.replace(/\.json(?:\.swap)?$/, "")).filter(isId))
  for (const id of p.storage.list("modules").filter(isId)) {
    // 목록 수신 중 잠금용으로 생성된 빈 폴더는 설치 기록이 아니다.
    if (p.storage.list("modules/" + id).some(f => f !== "staging")) ids.add(id)
  }
  return ids
}

// 표를 보는 동안 검증한 항목을 재사용한다. 작업 후에는 그 ID만 다시 읽는다.
export class Library {
  readonly admin: Admin
  readonly section: Section
  data: Catalog
  items = new Map<string, Item>()
  manager?: Update
  managerError = false
  checked = false
  error = ""

  constructor(admin: Admin, section: Section) {
    this.admin = admin
    this.section = section
    const local = localIds(admin.platform)
    const listings = new Map<string, Listing>()
    const available = section === "단축어"
      ? catalog(admin.platform, undefined, listings)
      : catalog(admin.platform, local)
    this.data = { available, listings }
    this.load(local)
  }

  private load(local: Set<string>) {
    const { available } = this.data
    const ids = this.section === "단축어" ? new Set([...available.keys(), ...local]) : local
    this.items.clear()
    for (const id of ids) this.items.set(id, moduleItem(this.admin, id, available.get(id), local.has(id), this.section))
    if (this.section === "업데이트") {
      this.managerError = false
      this.manager = undefined
      try {
        this.manager = managerUpdate(this.admin)
      } catch {
        this.managerError = true
      }
    }
  }

  reload(id: string) {
    // 다른 ID의 잠금으로 목록 저장이 중단돼도 이 ID의 발행 기록은 앞서갈 수 있다.
    const candidate = latestModule(this.admin.platform, id)
    if (candidate) this.data.available.set(id, candidate)
    else this.data.available.delete(id)
    const item = moduleItem(this.admin, id, candidate)
    this.items.set(id, item)
    return item
  }

  async refresh() {
    this.error = ""
    this.checked = false
    const data: Catalog = { available: new Map(), listings: new Map() }
    try {
      const commit = await refresh(this.admin, data)
      if (this.section === "업데이트") await checkManager(this.admin, commit)
    } catch (error) {
      const code = (error as { code?: string })?.code
      if (code === "BUSY" || code === "INCOMPATIBLE") this.error = messages[code]
      else this.error = this.section === "업데이트" ? failed : "단축어 목록을 불러오지 못했습니다. 잠시 후 다시 시도하세요."
      if (this.section === "업데이트") {
        const local = localIds(this.admin.platform)
        this.data.available = catalog(this.admin.platform, local)
        this.load(local)
      }
      return
    }
    this.data = data
    this.load(localIds(this.admin.platform))
    this.checked = true
  }

  get incomplete() {
    return this.managerError || [...this.items.values()].some(item => item.incomplete)
  }

  get updates() {
    const updates = [...this.items.values()].flatMap(item => item.update ? [item.update] : [])
    // 여러 항목을 선택해도 각각의 권한과 설정을 확인한다. Manager는 현재 실행을 끝내기 직전에 바꾼다.
    if (this.manager) updates.push(this.manager)
    return updates
  }

  async apply(updates: Update[]): Promise<ManagerExit | void> {
    for (const entry of updates) {
      if (entry.id === MANAGER.id) return (await entry.apply()) ? done : undefined
      if (this.items.get(entry.id)?.update !== entry) return
      const accepted = await entry.apply()
      this.reload(entry.id)
      if (!accepted) return
    }
    if (updates.length && !this.error) this.checked = true
  }

  static inspect(admin: Admin) {
    const lines: string[] = []
    for (const id of localIds(admin.platform)) {
      const item = moduleItem(admin, id, latestModule(admin.platform, id))
      try {
        admin.change(() => prune(admin.platform, moduleTarget(id)))
      } catch {
        /* 손상본은 보존한다. */
      }
      if (item.status) lines.push(item.status)
    }
    try {
      managerUpdate(admin)
    } catch {
      lines.push("Manager 갱신 기록 확인 필요")
    }
    return lines
  }
}
