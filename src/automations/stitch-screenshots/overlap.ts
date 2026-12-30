import type { Validation } from "../../contracts/module.ts"
import type { Dictionary } from "../../contracts/request.ts"
import { exact } from "../../sdk/validation.ts"

export type Input = { rows: number[][] }
type Cut = { bottom: number; top: number }
export type Plan = { overlaps: number[]; review: number[]; cuts: Cut[] }
export const maxHeight = 8192

export function validate(raw: Readonly<Dictionary>): Validation<Input> {
  const { rows } = raw
  if (
    !exact(raw, ["rows"]) || !Array.isArray(rows) || rows.length < 2 || rows.length > 10 ||
    !rows.every((r): r is number[] =>
      Array.isArray(r) && r.length > 0 && r.length <= maxHeight && r.every(Number.isSafeInteger),
    )
  ) return { ok: false }
  return { ok: true, value: { rows } }
}

// 다음 장의 앞부분 중 앞 장의 끝과 맞는 길이를 모두 찾는다.
// 같은 행이 수천 번 반복돼도 각 장을 선형 시간에 비교한다.
function prefixTable(pattern: number[]) {
  const table = new Uint32Array(pattern.length)
  let n = 0
  for (let i = 1; i < pattern.length; i++) {
    while (n && pattern[n] !== pattern[i]) n = table[n - 1]
    if (pattern[n] === pattern[i]) n++
    table[i] = n
  }
  return table
}

function fixed(a: number[], b: number[], limit: number, bottom: boolean) {
  const row = (rows: number[], i: number) => rows[bottom ? rows.length - 1 - i : i]
  const same = (i: number) => row(a, i) === row(b, i)
  let n = 0
  while (n < limit && same(n)) n++
  // 시계나 입력 커서가 바뀐 경우, 바깥 6% 안의 차이 뒤에 서로 다른 행으로
  // 구성된 고정 메뉴가 다시 이어질 때만 그 구간까지 비교에서 제외한다.
  if (limit >= 128 && n < limit * .06) {
    let start = n
    for (let i = n; i < limit * .06; i++) if (!same(i)) start = i + 1
    let end = start
    const values = new Set<number>()
    while (end < limit && same(end)) values.add(row(a, end++))
    if (end - start >= 12 && values.size >= 6) return end
  }
  return n
}

function match(a: number[], b: number[]) {
  const limit = Math.min(a.length, b.length)
  const head = fixed(a, b, limit, false), foot = fixed(a, b, limit, true)
  if (head + foot >= limit) return

  const body = b.slice(head, b.length - foot)
  const table = prefixTable(body)
  let n = 0
  for (let i = head; i < a.length - foot; i++) {
    while (n && body[n] !== a[i]) n = table[n - 1]
    if (body[n] === a[i]) n++
  }
  // 짧은 숫자 예시와 달리 실제 화면에서 가는 구분선이나 단색 여백은 근거가 부족하다.
  const minimum = limit < 128 ? 2 : Math.max(12, Math.ceil(limit / 100))
  if (n < minimum || n === limit - head - foot) return
  const distinct = limit < 128 ? 2 : 6
  const enough = (length: number) => length >= minimum && new Set(body.slice(0, length)).size >= distinct
  if (!enough(n) || enough(table[n - 1])) return

  // 같은 문구가 어느 한 장에 두 번 나오면 가장 긴 후보도 자동으로 채택하지 않는다.
  for (const rows of [a, b]) {
    let seen = false, j = 0
    for (const row of rows) {
      while (j && body[j] !== row) j = table[j - 1]
      if (body[j] === row) j++
      if (j === n) {
        if (seen) return
        seen = true
        j = table[j - 1]
      }
    }
  }
  // 겹침의 중앙 근처에 여백이 있으면 글자 위로 조정선이 지나가지 않도록 한다.
  let split = Math.ceil(n / 2), distance = n / 4
  for (let i = 2; i < n - 1; i++) {
    if (Math.abs(i - n / 2) <= distance && body[i - 2] === body[i - 1] &&
        body[i - 1] === body[i] && body[i] === body[i + 1]) {
      split = i
      distance = Math.abs(i - n / 2)
    }
  }
  return { overlap: n, cut: { bottom: foot + n - split, top: head + split } }
}

export function plan(rows: number[][]): Plan {
  const overlaps: number[] = [], review: number[] = [], cuts: Cut[] = []
  for (let i = 1; i < rows.length; i++) {
    const pair = match(rows[i - 1], rows[i])
    const start = cuts[i - 2]?.top ?? 0
    if (pair && start + pair.cut.bottom < rows[i - 1].length) {
      overlaps.push(pair.overlap)
      cuts.push(pair.cut)
    } else {
      overlaps.push(0)
      review.push(i)
      cuts.push({ bottom: 0, top: 0 })
    }
  }
  return { overlaps, review, cuts }
}
