import type { Validation } from "../../contracts/module.ts"
import type { Dictionary } from "../../contracts/request.ts"
import { exact } from "../../sdk/validation.ts"

export type LotsInput = { count: number; winners: number }
export type Ticket = { number: number; result: "당첨" | "꽝" }
export type LotsData = { tickets: Ticket[]; text: string }

export function validate(raw: Readonly<Dictionary>): Validation<LotsInput> {
  const { count, winners } = raw
  if (
    !exact(raw, ["count", "winners"]) ||
    typeof count !== "number" ||
    !Number.isInteger(count) ||
    count < 2 ||
    count > 20 ||
    typeof winners !== "number" ||
    !Number.isInteger(winners) ||
    winners < 1 ||
    winners >= count
  )
    return { ok: false }
  return { ok: true, value: { count, winners } }
}

export function label(ticket: Ticket) {
  return ticket.number + "번 " + ticket.result
}
