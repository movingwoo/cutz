import type { InteractiveContext, InteractiveExit } from "../../contracts/module.ts"
import { ask, choose, show } from "../../sdk/ui/dialogs.ts"
import { openImagePage } from "../../sdk/ui/image-page.ts"
import { dictionary } from "../../sdk/validation.ts"
import { gamePage } from "./page.ts"
import { checkNames, defaults, routes, splitList, type Assignment, type LadderData } from "./rules.ts"

const cancelled = { kind: "cancelled" } as const
const title = "Cutz 사다리 타기"

async function basicInput() {
  let people = String(defaults.count), outcomes = defaults.result, rest = defaults.rest
  const hint = "인원(2~10) 또는 이름을 입력하세요. 이름과 결과는 쉼표로 구분하고 남은 칸은 마지막 문구로 채워요."
  let error = ""
  for (;;) {
    const fields = await ask(title, [
      { label: "인원 또는 이름", value: people },
      { label: "결과", value: outcomes },
      { label: "나머지", value: rest },
    ], "시작", error ? error + "\n" + hint : hint)
    if (!fields) return null
    people = fields[0].trim()
    outcomes = fields[1].trim()
    rest = fields[2].trim()
    const names = /^(?:[2-9]|10)$/.test(people)
      ? Array.from({ length: Number(people) }, (_, i) => (i + 1) + "번")
      : splitList(people)
    const results = splitList(outcomes)
    error = checkNames(names)
    if (error) continue
    if (results.length > names.length) error = "결과 수가 참가자보다 많아요."
    else if (results.includes("") || (results.length < names.length && !rest)) error = "빈 결과를 입력해 주세요."
    else {
      while (results.length < names.length) results.push(rest)
      return { names, results }
    }
  }
}

const label = ({ name, slot, result }: Assignment) => name + " · " + slot + "번 칸 · " + result

async function basicResults(assignments: Assignment[]): Promise<InteractiveExit> {
  const remaining = assignments.slice()
  const opened: string[] = []
  while (remaining.length) {
    const pick = await choose("사다리 타기", opened.join("\n") || "참가자를 선택하세요.",
      [...remaining.map((a) => a.name), "전체 확인"], "판 취소")
    if (pick < 0) return cancelled
    if (pick === remaining.length) break
    opened.push(label(remaining.splice(pick, 1)[0]))
  }
  await show("전체 결과", assignments.map(label).join("\n"))
  return { kind: "done" }
}

const screen = { open: () => openImagePage(gamePage), basicInput, basicResults }

export async function interactive(ctx: InteractiveContext<LadderData>, ui = screen): Promise<InteractiveExit> {
  let page: Awaited<ReturnType<typeof screen.open>> | undefined
  let input: unknown
  try {
    page = await ui.open()
    // 보이는 화면에서 시작을 누른 뒤에만 입력을 읽고, 같은 창에 판을 보낸다.
    input = await page.next()
  } catch {
    await page?.close().catch(() => {})
    page = undefined
    input = await ui.basicInput()
  }
  try {
    if (!dictionary(input)) return cancelled
    const result = await ctx.execute(input, { kind: "submit", sequence: 1 })
    if (!result.ok) {
      await page?.call("stop", result.error.message).catch(() => {})
      return { kind: "failed", error: result.error }
    }
    const { assignments } = result.data
    if (page) {
      const paths = routes(assignments.map((a) => a.slot))
      const shown = await page.call("play", assignments, paths).catch(() => false)
      if (shown === null) return cancelled
      if (shown === true) {
        const signal = await page.next().catch(() => null)
        return signal === "complete" ? { kind: "done" } : cancelled
      }
      await page.call("stop", "화면을 닫으면 기본 메뉴에서 같은 판을 확인할 수 있어요.").catch(() => {})
    }
    // 기본 메뉴는 창이 닫힌 후에만 연다. 이미 추첨한 결과를 그대로 쓴다.
    await page?.close().catch(() => {})
    page = undefined
    return await ui.basicResults(assignments)
  } finally {
    await page?.close().catch(() => {})
  }
}
