import type { Dictionary, Json, RunError, RunResult } from "./request.ts"

export type Validation<I> = { ok: true; value: I } | { ok: false }
type Cancelled = { kind: "cancelled" }
type Failed = { kind: "failed"; error: RunError }
export type InteractiveExit = { kind: "done" } | Cancelled | Failed
export type SettingsExit = { kind: "save"; value: Dictionary } | Cancelled | Failed
export type Action = { kind: "submit"; sequence: 1 } | { kind: "retry"; sequence: number }
export type ModuleContext = { readonly id: string; readonly settings: Readonly<Dictionary> }
export type RunContext = ModuleContext & {
  random(): number
  readonly store?: {
    read(key: string): Promise<Json | undefined>
    write(key: string, value: Json): Promise<void>
  }
  readonly secrets?: { get(name: string): string | undefined }
  readonly network?: { get(url: string): Promise<Json> }
}
export type InteractiveContext<D extends Dictionary> = ModuleContext & {
  execute(raw: Dictionary, action: Action): Promise<RunResult<D>>
}
export type ModuleSpec<I extends Dictionary = Dictionary, D extends Dictionary = Dictionary> = {
  validate(raw: Readonly<Dictionary>): Validation<I>
  run(input: Readonly<I>, context: RunContext): D | Promise<D>
  interactive?(context: InteractiveContext<D>): Promise<InteractiveExit>
  settings?(context: ModuleContext): Promise<SettingsExit>
}
export type InstalledSpec = ModuleSpec & Required<Pick<ModuleSpec, "interactive">>
