import type { InteractiveContext, InteractiveExit } from "../../contracts/module.ts"
import { ask, choose, show } from "../../sdk/ui/dialogs.ts"
import { presentBoard } from "./board.ts"
import { label, validate, type LotsData, type LotsInput, type Ticket } from "./rules.ts"

export type LotsUI = {
  ask(defaults: LotsInput): Promise<LotsInput | null>
  board: typeof presentBoard
  pick(numbers: number[], opened: Ticket[]): Promise<number | "all" | "cancel">
  showAll(tickets: Ticket[]): Promise<void>
}

const screen: LotsUI = {
  board: presentBoard,
  async ask(defaults) {
    let count = String(defaults.count)
    let winners = String(defaults.winners)
    const help = "첫 칸에 인원(2~20명), 둘째 칸에 당첨 수(1명 이상, 인원 미만)를 정수로 입력하세요."
    let message = help
    for (;;) {
      const fields = await ask(
        "Cutz 제비 뽑기",
        [
          { label: "인원", value: count },
          { label: "당첨 수", value: winners },
        ],
        "제비 섞기",
        message,
      )
      if (!fields) return null
      count = fields[0].trim()
      winners = fields[1].trim()
      if (/^\d+$/.test(count) && /^\d+$/.test(winners)) {
        const result = validate({ count: Number(count), winners: Number(winners) })
        if (result.ok) return result.value
      }
      message = "입력값을 확인하세요.\n" + help
    }
  },
  async pick(numbers, opened) {
    const index = await choose(
      "제비 뽑기",
      opened.length ? opened.map(label).join("\n") : "번호를 고르세요.",
      [...numbers.map((n) => n + "번"), "전체 확인"],
      "판 취소",
    )
    if (index === numbers.length) return "all"
    return numbers[index] ?? "cancel"
  },
  async showAll(tickets) {
    await show("전체 결과", tickets.map(label).join("\n"))
  },
}

export async function interactive(
  ctx: InteractiveContext<LotsData>,
  ui: LotsUI = screen,
): Promise<InteractiveExit> {
  const input = await ui.ask({ count: 3, winners: 1 })
  if (!input) return { kind: "cancelled" }
  const result = await ctx.execute(input, { kind: "submit", sequence: 1 })
  if (!result.ok) return { kind: "failed", error: result.error }

  const { tickets } = result.data
  const outcome = await ui.board(tickets)
  if (outcome === "completed") return { kind: "done" }
  if (outcome === "closed") return { kind: "cancelled" }

  // 번호는 처음 섞은 순서에 고정하고, 다음 사람에게는 남은 번호만 전달한다.
  // 화면을 열 수 없을 때도 같은 제비를 사용하고, 열린 결과를 메뉴에 계속 표시한다.
  const remaining = new Set(tickets.map((t) => t.number))
  while (remaining.size > 0) {
    const choice = await ui.pick([...remaining], tickets.filter((t) => !remaining.has(t.number)))
    if (choice === "cancel") return { kind: "cancelled" }
    if (choice === "all") break
    remaining.delete(choice)
  }
  await ui.showAll(tickets)
  return { kind: "done" }
}
