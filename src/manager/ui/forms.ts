import type { Dictionary, Platform, NumberField } from "../../core/contracts.ts"
import { inRange } from "../../core/validation.ts"

export async function form(
  p: Pick<Platform, "ui">,
  title: string,
  fields: NumberField[] = [],
  initial: Dictionary = {}
) {
  const values: Dictionary = {}
  for (const field of fields) {
    const value = initial[field.key]
    const number = await p.ui.number(title, field, inRange(value, field) ? value : field.default)
    if (number === undefined) return undefined
    values[field.key] = number
  }
  return values
}
