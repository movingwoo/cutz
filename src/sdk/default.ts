import type { ModuleSpec } from "../contracts/module.ts"
import { confirm, show } from "./ui/dialogs.ts"

export function withDefault(spec: ModuleSpec, title: string): ModuleSpec {
  return Object.freeze<ModuleSpec>({
    ...spec,
    async interactive(ctx) {
      if (!(await confirm(title, "실행할까요?", "실행"))) return { kind: "cancelled" }
      const r = await ctx.execute({}, { kind: "submit", sequence: 1 })
      if (!r.ok) return { kind: "failed", error: r.error }
      await show(title, typeof r.data.text === "string" ? r.data.text : JSON.stringify(r.data))
      return { kind: "done" }
    },
  })
}
