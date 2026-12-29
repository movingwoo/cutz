import type { Dialogs } from "../core/contracts.ts"
import { ensure } from "../core/errors.ts"
import { record } from "../core/validation.ts"

type Item = Record<string, unknown>
type Choice = [label: string, action: string, id?: string]
const title = "Cutz Manager"

async function pick(ui: Dialogs, title: string, message: string, options: Choice[]) {
  const index = await ui.choose(title, message, options.map(([label]) => label))
  const choice = options[index]
  if (choice) return { action: choice[1], id: choice[2] ?? "" }
  return undefined
}

function itemActions(item: Item): Choice[] {
  const actions: Choice[] = []
  const added = (item.current || item.found) && item.found !== false
  if (item.kind !== "module") {
    if (item.pending) actions.push(["추가 확인", "confirm"])
    if (added && item.kind === "helper") actions.push(["이름 확인", "sync"])
    if (added && item.kind === "linked" && !item.linked) actions.push(["연결", "module"])
    if (added && (item.kind === "standalone" || (item.kind === "linked" && item.linked)))
      actions.push(["단축어 실행", "run"])
    const retry = item.preconfigured ? "단축어 추가 화면 열기" : "다시 받기"
    actions.push([item.fileUpdate ? "갱신" : added || item.pending ? retry : "받기", "get"])
    if (item.template && !item.preconfigured) actions.push(["모듈 ID 복사 · " + item.id, "copyID"])
    if (!item.pending && (!item.current || !added || item.fileUpdate))
      actions.push(["추가됨", "confirm"])
    if (item.pending) actions.push(["추가 대기 취소", "cancelPending"])
    actions.push(["단축어 앱에서 편집", "edit"])
    if (item.previous) actions.push(["이전 파일 받기", "previous"])
    if (item.found != null || item.current) actions.push(["추가 상태 초기화", "forget"])
  }
  if (item.available && !item.linked && !item.template && !(added && item.kind === "linked"))
    actions.push(["모듈만 설치", "module"])
  if (item.linked) {
    if (item.moduleUpdate) actions.push(["모듈 업데이트", "module"])
    actions.push(["Manager에서 실행", "manual"])
    if (item.settings) actions.push(["설정 변경", "settings"])
    if (item.restore) actions.push(["이전 버전 복원", "restore"])
    actions.push(["재설치", "reinstall"], ["모듈 삭제", "remove"])
  }
  return actions
}

async function detail(ui: Dialogs, item: Item) {
  const options = itemActions(item)
  if (!options.length) {
    await ui.show(String(item.name), "업데이트에서 새로고침하세요.")
    return
  }
  const choice = await pick(ui, String(item.name), String(item.description), options)
  return choice ? { action: choice.action, id: item.id } : undefined
}

// 화면을 열 수 없어도 같은 Manager가 선택한 명령의 검증, 사용자 승인, 설치를 처리한다.
export async function basicCommand(ui: Dialogs, model: unknown, toolsOnly = false) {
  ensure(record(model) && Array.isArray(model.items))
  const tools = (i: Item) => i.kind === "helper" || i.kind === "launcher"
  const items = model.items.filter(record).filter(i => tools(i) === toolsOnly)
  if (toolsOnly) {
    const choices: Choice[] = items.map(i => [String(i.name), "detail", String(i.id)])
    if (model.moduleImport) choices.push(["개발 모듈 가져오기", "importModules"])
    if (model.dev) choices.push(["개발 파일 가져오기", "import"])
    while (choices.length) {
      const choice = await pick(ui, "관리 도구", "", choices)
      if (choice?.action !== "detail") return choice ?? null
      const item = items.find(i => i.id === choice.id)
      ensure(item)
      const command = await detail(ui, item)
      if (command) return command
    }
    return null
  }
  const mine = items.filter((i) => i.current || i.pending || i.found || i.linked)
  const home = ["둘러보기", "내 단축어", "업데이트", "설정"]
  while (true) {
    const tab = await ui.choose(title, "", home)
    if (tab < 0) return null
    if (tab === 2 || tab === 3) {
      const choices: Choice[] = []
      if (tab === 2) {
        if (model.githubUpdates) choices.push(["GitHub 업데이트 확인", "updates"])
        if (model.moduleFeed) choices.push(["모듈 새로고침", "refreshModules"])
        if (model.update) choices.push(["Manager 업데이트", "managerUpdate"])
        for (const i of items) {
          if (i.fileUpdate) choices.push([i.name + " 단축어 갱신", "get", String(i.id)])
          if (i.moduleUpdate) choices.push([i.name + " 모듈 업데이트", "module", String(i.id)])
        }
        choices.push(["새로고침", "refresh"])
      } else {
        choices.push(["설치 상태 점검", "inspect"], ["Manager 복구", "recover"])
      }
      const command = await pick(ui, title, "", choices)
      if (command) return command
      continue
    }
    const list = tab === 1 ? mine : items
    const message = model.unavailable ? "업데이트에서 새로고침하세요." : ""
    if (!list.length) {
      await ui.show(title, message || (tab === 0 ? "등록된 모듈이 없습니다." : "추가한 단축어가 없습니다."))
      continue
    }
    while (true) {
      const labels = list.map((i) => String(i.name) + (i.pending ? " · 추가 대기" : i.linked ? " · 설치됨" : ""))
      const item = list[await ui.choose(title, message, labels)]
      if (!item) break
      const choice = await detail(ui, item)
      if (choice) return choice
    }
  }
}

