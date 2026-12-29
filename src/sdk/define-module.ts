import type { Dictionary } from "../contracts/request.ts"
import type { ModuleSpec } from "../contracts/module.ts"

export function defineModule<I extends Dictionary, D extends Dictionary>(
  spec: ModuleSpec<I, D>,
): Readonly<ModuleSpec<I, D>> {
  return Object.freeze(spec)
}
