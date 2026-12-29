import type { Dictionary, Json } from "../contracts/request.ts"

export function record(value: unknown): value is Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false
  const proto = Object.getPrototypeOf(value)
  return proto === null || (Object.getPrototypeOf(proto) === null && proto.constructor?.name === "Object")
}

export function isJson(value: unknown, seen = new Set<object>()): value is Json {
  if (value === null || typeof value === "string" || typeof value === "boolean") return true
  if (typeof value === "number") return Number.isFinite(value)
  if (!record(value) && !Array.isArray(value)) return false
  if (seen.has(value) || Object.getOwnPropertySymbols(value).length) return false
  const keys = Object.keys(value)
  if (Array.isArray(value) && (value.length !== keys.length || keys.some((k, i) => k !== String(i)))) return false
  if (Object.getOwnPropertyNames(value).length !== keys.length + Number(Array.isArray(value))) return false
  seen.add(value)
  const ok = keys.every((k) => isJson(Object.getOwnPropertyDescriptor(value, k)?.value, seen))
  seen.delete(value)
  return ok
}
export const dictionary = (v: unknown): v is Dictionary => record(v) && isJson(v)
export function exact(value: object, keys: string[]) {
  return (
    Object.keys(value).length === keys.length && keys.every((k) => Object.prototype.hasOwnProperty.call(value, k))
  )
}
