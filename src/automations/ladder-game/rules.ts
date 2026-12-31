import type { Validation } from "../../contracts/module.ts"
import type { Dictionary } from "../../contracts/request.ts"
import { exact } from "../../sdk/validation.ts"

export type LadderInput = { names: string[]; results: string[] }
export type Assignment = { name: string; slot: number; result: string }
export type LadderData = { assignments: Assignment[] }

export const defaults = { count: 4, result: "당첨", rest: "꽝" }

// 입력 화면에도 그대로 포함한다. 쉼표가 연속되거나 중간 줄이 비어 있으면 위치를 보존한다.
export function splitList(text: string) {
  return text.trim().split(/,|\r\n?|\n/).map((item) => item.trim())
}

export function checkNames(names: string[]) {
  if (names.length < 2 || names.length > 10) return "참가자는 2~10명으로 정해 주세요."
  const seen = new Set<string>()
  for (const [index, name] of names.entries()) {
    if (!name) return (index + 1) + "번째 이름을 입력해 주세요."
    const key = name.normalize("NFC")
    if (seen.has(key)) return (index + 1) + "번째 이름이 앞의 이름과 같아요."
    seen.add(key)
  }
  return ""
}

export function validate(raw: Readonly<Dictionary>): Validation<LadderInput> {
  const { names, results } = raw
  if (
    !exact(raw, ["names", "results"]) ||
    !Array.isArray(names) || !Array.isArray(results) ||
    names.length !== results.length ||
    !names.every((name) => typeof name === "string") ||
    !results.every((result) => typeof result === "string")
  ) return { ok: false }
  const trimmed = names.map((name) => name.trim())
  const labels = results.map((result) => result.trim())
  if (checkNames(trimmed) || labels.includes("")) return { ok: false }
  return { ok: true, value: { names: trimmed, results: labels } }
}

// 열마다 도착 칸 번호를 들고 내려간다. 첫 교차로 정순 배치에도 가로선을 만들고,
// 이후 홀수·짝수 열에서 번갈아 이웃한 두 번호를 정렬하면 각 번호가 자기 칸에 닿는다.
// 각 경로의 값은 출발점부터 매 줄을 지난 뒤의 열 번호다. 한 줄에서 두 번 꺾이지 않는다.
export function routes(slots: number[]) {
  const lanes = slots.map((_, index) => index)
  const paths = lanes.map((index) => [index])
  function row(start: number, weave: boolean) {
    let changed = false
    for (let i = start; i + 1 < lanes.length; i += 2) {
      if (!weave && slots[lanes[i]] < slots[lanes[i + 1]]) continue
      const left = lanes[i]
      lanes[i] = lanes[i + 1]
      lanes[i + 1] = left
      changed = true
    }
    if (changed) lanes.forEach((player, column) => paths[player].push(column))
  }
  for (let i = 0; i < 4; i++) row(lanes.length === 2 ? 0 : i % 2, true)
  for (let i = 0; i < lanes.length; i++) row(i % 2, false)
  return paths
}
