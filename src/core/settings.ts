import type { Dictionary, InstalledModule, Manifest, Platform } from "./contracts.ts"
import { ensure } from "./errors.ts"
import { readJson, putJson } from "./io.ts"
import { dictionary, isId, isUUID, validFields } from "./validation.ts"

export function settingsPath(id: string, settingsId: string) {
  ensure(isId(id) && isUUID(settingsId))
  return `settings/${id}/${settingsId}.json`
}

export function readSettings(p: Platform, id: string, key?: string): Dictionary {
  if (!key) return {}
  const data = readJson(p, settingsPath(id, key))
  ensure(dictionary(data))
  return data
}

export function installedSettings(p: Platform, mod: Manifest, ref: InstalledModule) {
  const values = readSettings(p, mod.id, ref.settingsId)
  ensure(
    validFields(mod.settingsFields, values),
    "VERIFY_FAILED",
    "설정을 확인할 수 없습니다. 설정을 다시 저장하세요."
  )
  return values
}

export function writeSettings(p: Platform, mod: Manifest, values: Dictionary) {
  ensure(validFields(mod.settingsFields, values), "INVALID_INPUT")
  if (!mod.settingsFields?.length) return undefined
  const id = p.uuid()
  putJson(p, settingsPath(mod.id, id), values)
  return id
}
