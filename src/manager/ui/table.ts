import type { Admin, ManagerExit } from "../../contracts/manager.ts"
import { ask, choose } from "../../sdk/ui/dialogs.ts"
import { tableAvailable } from "../../sdk/ui/table-available.ts"
import { listName } from "./actions.ts"
import { basic, fallback } from "./basic.ts"
import { defaults, filtered } from "./filter.ts"
import { current, hint, Library, page, warning, type Section } from "./library.ts"

type Task = () => Promise<ManagerExit | void>
type Edit = () => Promise<void>

// 표에서만 쓰는 버튼은 열어 둔 채 갱신한다. 승인이나 실행은 표가 닫힌 뒤 한 번만 진행한다.
function makeTable(library: Library) {
  const table = new UITable()
  table.showSeparators = true
  let filter = defaults()
  let offset = 0
  let selection: Task | undefined
  let pending: Promise<void> | undefined
  let closed = false
  let displayFailed = false
  let busy = false

  function row(height: number) {
    const item = new UITableRow()
    item.height = height
    return item
  }
  function text(title: string, subtitle?: string) {
    const item = row(subtitle ? 66 : 50)
    item.addText(title, subtitle)
    table.addRow(item)
  }
  function select(run: Task) {
    if (!closed && !selection && !pending) selection = run
  }
  function button(row: UITableRow, label: string, edit: Edit) {
    const cell = row.addButton(label)
    cell.centerAligned()
    cell.widthWeight = 1
    cell.dismissOnTap = false
    cell.onTap = () => {
      if (closed || selection || pending) return
      pending = Promise.resolve().then(edit).catch(() => {
        library.error = "작업을 완료하지 못했습니다. 다시 시도하세요."
      }).finally(() => {
        pending = undefined
        if (closed) return
        try {
          draw()
          table.reload()
        } catch {
          displayFailed = true
        }
      })
      return pending
    }
  }
  function selectable(item: UITableRow, run: Task) {
    item.dismissOnSelect = true
    item.onSelect = () => select(run)
    table.addRow(item)
  }

  function drawPage<T>(entries: T[], drawEntry: (entry: T) => void) {
    const { rows, start, previous, next, range } = page(entries, offset)
    offset = start
    for (const entry of rows) drawEntry(entry)
    if (!range) return
    const controls = row(52)
    if (previous !== undefined) button(controls, "이전", async () => { offset = previous })
    controls.addText(range).widthWeight = 2
    if (next !== undefined) button(controls, "더 보기", async () => { offset = next })
    table.addRow(controls)
  }

  function changeFilter(next: typeof filter) {
    filter = next
    offset = 0
  }

  async function refresh() {
    busy = true
    draw()
    table.reload()
    try {
      await library.refresh()
      if (library.checked) offset = 0
    } finally {
      busy = false
    }
  }

  function shortcuts() {
    const { rows, stages, categories, total } = filtered(library, filter)
    if (!total) {
      text("목록이 비어 있습니다.", "목록 새로고침을 눌러 단축어를 불러오세요.")
      return
    }
    const controls = row(50)
    button(controls, "검색", async () => {
      const result = await ask("단축어 검색", [{ label: "이름, 설명, 태그", value: filter.query }], "검색")
      if (result) changeFilter({ ...filter, query: result[0].trim() })
    })
    if (stages.length > 1 || filter.stage) button(controls, "상태", async () => {
      const index = await choose("상태", "", ["전체", ...stages])
      if (index >= 0) changeFilter({ ...filter, stage: stages[index - 1] })
    })
    if (categories.length > 1 || filter.category) button(controls, "분류", async () => {
      const index = await choose("분류", "", ["전체", ...categories])
      if (index >= 0) changeFilter({ ...filter, category: categories[index - 1] })
    })
    if (total > 1) button(controls, "정렬", async () => {
      const index = await choose("정렬", "", ["상태순", "가나다순"])
      if (index >= 0) changeFilter({ ...filter, byName: index === 1 })
    })
    table.addRow(controls)

    const conditions = [filter.query && "‘" + filter.query + "’", filter.stage, filter.category, filter.byName && "가나다순"]
      .filter(Boolean).join(" · ")
    if (conditions) {
      const item = row(64)
      item.addText(rows.length + "개 / 전체 " + total + "개", conditions).widthWeight = 3
      button(item, "초기화", async () => changeFilter(defaults()))
      table.addRow(item)
    }
    if (!rows.length) text("일치하는 단축어가 없습니다.")
    const subtitleFont = Font.footnote()
    drawPage(rows, entry => {
      const item = row(70)
      const name = item.addText(listName(entry.name), entry.description || undefined)
      name.widthWeight = 3
      name.subtitleFont = subtitleFont
      const state = item.addText(entry.stage)
      state.widthWeight = 1
      state.centerAligned()
      selectable(item, async () => {
        const detail = library.reload(entry.id).shortcut
        if (!detail) return
        const choice = await basic(detail)
        if (!choice?.run) return
        const exit = await choice.run()
        if (!exit) library.reload(entry.id)
        return exit
      })
    })
  }

  function updates() {
    const updates = library.updates
    if (library.incomplete) text("설치 상태 확인 필요", warning)
    if (!updates.length) {
      if (!library.error && !library.incomplete) text(library.checked ? current : hint)
      return
    }
    if (updates.length > 1) {
      const item = row(50)
      const all = item.addButton("모두 업데이트")
      all.centerAligned()
      all.dismissOnTap = true
      all.onTap = () => select(() => library.apply(updates))
      table.addRow(item)
    }
    drawPage(updates, update => {
      const item = row(70)
      item.addText(listName(update.name), update.detail)
      selectable(item, () => library.apply([update]))
    })
  }

  function draw() {
    table.removeAllRows()
    const checking = library.section === "업데이트"
    if (busy) {
      text(library.section, checking ? hint : "단축어 목록을 불러옵니다.")
      return
    }
    const header = row(66)
    const count = checking ? library.updates.length : [...library.items.values()].filter(i => i.shortcut).length
    header.addText(library.section, count ? count + "개" : undefined).widthWeight = 1
    button(header, checking ? "업데이트 확인" : "목록 새로고침", refresh)
    table.addRow(header)
    if (library.error) {
      const title = library.partial && count ? "일부 업데이트 확인 실패" : "업데이트 확인 실패"
      text(checking ? title : "목록 새로고침 실패", library.error)
    }
    if (checking) updates()
    else shortcuts()
  }

  return async () => {
    selection = undefined
    closed = false
    draw()
    try {
      await table.present(false)
    } finally {
      closed = true
      await pending
    }
    if (displayFailed) throw Error("표 갱신 실패")
    return selection as Task | undefined
  }
}

export async function browse(admin: Admin, section: Section): Promise<ManagerExit | void> {
  const library = new Library(admin, section)
  let present
  if (tableAvailable()) {
    try {
      present = makeTable(library)
    } catch {
      /* 표를 생성할 수 없으면 기본 메뉴를 사용한다. */
    }
  }
  while (present) {
    let run
    try {
      run = await present()
    } catch {
      // 표시 오류에만 대체 메뉴를 연다. 이미 시작한 작업은 다시 실행하지 않는다.
      break
    }
    if (!run) return
    const exit = await run()
    if (exit) return exit
  }
  const choice = await basic(fallback(library))
  return choice?.run?.()
}
