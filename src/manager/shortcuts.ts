import type { Admin } from "../contracts/manager.ts"
import type { Platform, Shortcut, Verified } from "../contracts/package.ts"
import { isId, validateShortcut } from "../packages/format.ts"
import { ensure } from "../packages/errors.ts"
import { readJson, putJson } from "../packages/io.ts"
import { latest } from "../packages/activate.ts"
import { sameShortcut } from "../packages/verify.ts"
import { record } from "../sdk/validation.ts"
import { confirm } from "../sdk/ui/dialogs.ts"

export type Receipt = { current?: Shortcut; previous?: Shortcut; pending?: Shortcut; found?: boolean }
function file(id: string) {
  ensure(isId(id))
  return "shortcuts/" + id + ".json"
}
export function receipt(p: Platform, id: string): Receipt {
  const v = readJson(p, file(id)) ?? {}
  ensure(record(v))
  for (const f of [v.current, v.pending, v.previous]) {
    if (f === undefined) continue
    validateShortcut(f)
    ensure(f.id === id)
  }
  return v as Receipt
}
function save(admin: Admin, id: string, before: Receipt, after: Receipt) {
  admin.change(() => {
    ensure(JSON.stringify(receipt(admin.platform, id)) === JSON.stringify(before), "BUSY")
    putJson(admin.platform, file(id), after)
  })
}
export async function deliver(admin: Admin, v: Verified, existing = false) {
  const { manifest: m, shortcut } = v.descriptor
  const r = receipt(admin.platform, m.id)
  ensure(shortcut && !r.pending && !sameShortcut(r.current, shortcut))
  if (
    !(await confirm(
      m.name,
      existing ? "단축어 이름과 실행 ID를 확인했나요?" : "단축어 앱에서 동작과 실행 ID를 확인하세요.\n" + m.id,
      existing ? "연결" : "받기",
    ))
  )
    return
  admin.change(() => {
    ensure(
      latest(admin.platform, m)?.hash === v.hash &&
        JSON.stringify(receipt(admin.platform, m.id)) === JSON.stringify(r),
      "BUSY",
    )
    putJson(
      admin.platform,
      file(m.id),
      existing ? { previous: r.current, current: shortcut } : { ...r, pending: shortcut },
    )
  })
  if (!existing) {
    try {
      Safari.open(shortcut.iCloudURL)
    } catch (e) {
      save(admin, m.id, { ...r, pending: shortcut }, r)
      throw e
    }
  }
}
export async function confirmPending(admin: Admin, id: string) {
  const r = receipt(admin.platform, id)
  ensure(r.pending)
  const choice = await confirm(
    "추가 확인",
    r.pending.name + "\n단축어의 실행 ID가 " + id + "인지 확인하세요.",
    "확인",
  )
  if (choice) save(admin, id, r, { current: r.pending, previous: r.current })
  return choice
}
export async function forget(admin: Admin, id: string) {
  const r = receipt(admin.platform, id)
  if (await confirm("추가 기록 지우기", "단축어 앱의 파일은 그대로 남습니다.", "지우기", true))
    save(admin, id, r, r.pending ? { ...r, pending: undefined } : {})
}
export async function inventory(admin: Admin, ids: string[]) {
  const rows = ids.map((id) => ({ id, r: receipt(admin.platform, id) })).filter((e) => e.r.current)
  const helper = "Cutz 목록 확인"
  const names = [helper, ...rows.map((e) => e.r.current!.name)]
  const url = new CallbackURL("shortcuts://x-callback-url/run-shortcut")
  url.addParameter("name", helper)
  url.addParameter("input", "text")
  // Mac에서 공유한 한글 이름은 자모가 분리된 형태로 저장될 수도 있다.
  const variants = new Set(names.flatMap((n) => [n.normalize("NFC"), n.normalize("NFD")]))
  url.addParameter("text", [...variants].map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"))
  const response = await url.open()
  ensure(typeof response?.result === "string" && response.result.length <= 32000)
  const found = response.result.split(/\r?\n/).map((v) => v.trim().normalize("NFC"))
  ensure(found?.includes(helper))
  for (const { id, r } of rows)
    save(admin, id, r, { ...r, found: found.includes(r.current!.name.normalize("NFC")) })
}
