import type { Platform, State, Target, Verified } from "../contracts/package.ts"
import { fetchCode } from "../platform/transport.ts"
import { activate, stage } from "./activate.ts"
import { transaction } from "./state.ts"

export function approval(p: Platform, v: Verified, old?: Verified) {
  const { manifest: m, revision } = v.descriptor
  const lines = [
    p.channel === "dev"
      ? [p.repository, "Scriptable · CutzPackages/dev"].filter(Boolean).join(" · ")
      : p.repository,
    m.name + " " + m.version + " · 발행 " + revision,
    m.changes,
  ]
  if (m.description !== m.changes) lines.push(m.description)
  for (const [field, label] of [
    ["requiredApps", "필요한 앱"],
    ["permissions", "권한"],
    ["networkHosts", "통신 대상"],
  ] as const) {
    const values = m[field]
    lines.push(label + "  " + (values.join(", ") || "없음"))
    if (old && JSON.stringify(values) !== JSON.stringify(old.descriptor.manifest[field]))
      lines.push("변경된 " + label + " 확인 필요")
  }
  return lines.join("\n")
}
export async function install(
  p: Platform,
  t: Target,
  state: State,
  v: Verified,
  guard: <T>(work: () => T) => T,
  repair = false,
  reuse = false,
  resetSettings = false,
) {
  const code = await fetchCode(p, v.descriptor.sha256)
  const dir = stage(p, t, v, code)
  try {
    return guard(() => transaction(p, t, (tx) => activate(p, t, tx, state, v, dir, repair, reuse, resetSettings)))
  } finally {
    p.storage.remove(dir.slice(0, -1))
  }
}
