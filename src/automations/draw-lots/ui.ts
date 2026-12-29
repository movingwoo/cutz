import type { InteractiveContext, InteractiveExit } from "../../contracts/module.ts"
import { revealCard } from "../../sdk/ui/card.ts"
import { ask, choose, show } from "../../sdk/ui/dialogs.ts"
import { label, validate, type LotsData, type LotsInput, type Ticket } from "./rules.ts"

export type LotsUI = {
  ask(defaults: LotsInput): Promise<LotsInput | null>
  pick(numbers: number[]): Promise<number | "all" | "cancel">
  reveal(ticket: Ticket): Promise<"next" | "cancel">
  confirmAll(): Promise<"yes" | "no" | "cancel">
  showAll(tickets: Ticket[]): Promise<void>
}

const screen: LotsUI = {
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
  async pick(numbers) {
    const labels = numbers.map((n) => n + "번")
    const index = await choose(
      "제비를 고르세요",
      "남은 제비 " + numbers.length + "장",
      [...labels, "전체 보기"],
      "판 취소",
    )
    if (index === numbers.length) return "all"
    return numbers[index] ?? "cancel"
  },
  async reveal(ticket) {
    const action = await revealCard({
      title: ticket.number + "번 제비",
      text: ticket.result,
      buttons: ["다음 사람", "판 취소"],
    })
    return action === 1 ? "cancel" : "next"
  },
  async confirmAll() {
    const action = await choose(
      "전체 보기",
      "남은 제비까지 모두 공개하고 이 판을 마칠까요?",
      ["모두 공개", "계속 뽑기"],
      "판 취소",
    )
    return action === 0 ? "yes" : action === 1 ? "no" : "cancel"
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

  // 번호는 처음 섞은 순서에 고정하고, 다음 사람에게는 남은 번호만 전달한다.
  const { tickets } = result.data
  const remaining = new Set(tickets.map((t) => t.number))
  while (remaining.size > 0) {
    const choice = await ui.pick([...remaining])
    if (choice === "cancel") return { kind: "cancelled" }
    if (choice === "all") {
      const answer = await ui.confirmAll()
      if (answer === "cancel") return { kind: "cancelled" }
      if (answer === "no") continue
      break
    }
    if (!remaining.delete(choice)) continue
    if ((await ui.reveal(tickets[choice - 1])) === "cancel") return { kind: "cancelled" }
  }
  await ui.showAll(tickets)
  return { kind: "done" }
}
