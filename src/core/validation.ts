import type {
  Dictionary,
  Json,
  ManagerRequest,
  Manifest,
  NumberField,
  QuantityPicker,
  Registry,
  ManagerInfo,
  ModuleInfo,
} from "./contracts.ts"
import { ensure } from "./errors.ts"

export function record(value: unknown): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.prototype.toString.call(value) === "[object Object]"
  )
}

export function isJson(value: unknown, seen = new Set<object>()): value is Json {
  if (value === null || typeof value === "boolean" || typeof value === "string") return true
  if (typeof value === "number") return Number.isFinite(value)
  if (!record(value) && !Array.isArray(value)) return false
  if (seen.has(value)) return false
  seen.add(value)
  const ok = Object.values(value).every((item) => isJson(item, seen))
  seen.delete(value)
  return ok
}

export function dictionary(value: unknown): value is Dictionary {
  return record(value) && isJson(value)
}

export const isId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(value)
export const isHash = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value)
export const isUUID = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(value)
export const positive = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) > 0
export const version = (value: unknown): value is string =>
  typeof value === "string" &&
  /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(value) &&
  value.split(".").every((n) => Number.isSafeInteger(Number(n)))
export const validTag = (tag: unknown): tag is string =>
  typeof tag === "string" && tag[0] === "v" && version(tag.slice(1))
export const validAsset = (asset: string) => /^[a-z][a-z0-9-]*-\d+\.\d+\.\d+\.js$/.test(asset)
export const validShortcutAsset = (asset: string) => /^[a-z][a-z0-9-]*-\d+\.\d+\.\d+\.shortcut$/.test(asset)
export const validCloudLink = (url: unknown): url is string =>
  typeof url === "string" && /^https:\/\/www\.icloud\.com\/shortcuts\/[0-9a-fA-F]{32}$/.test(url)

export function compare(left: string, right: string): number {
  ensure(version(left) && version(right))
  const a = left.split(".").map(Number)
  const b = right.split(".").map(Number)
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
}

export function requestId(value: unknown): string | undefined {
  const id = record(value) ? value.id : value
  return isId(id) ? id : undefined
}

export function parseRequest(value: unknown): ManagerRequest {
  if (value == null) return { kind: "manage" }
  if (isId(value)) return { kind: "run", source: "id", id: value, input: {} }
  ensure(
    record(value) &&
      Object.keys(value).sort().join(",") === "id,input,op,schema" &&
      value.schema === 1 &&
      value.op === "run" &&
      isId(value.id) &&
      dictionary(value.input),
    "INVALID_INPUT"
  )
  return { kind: "run", source: "dictionary", id: value.id, input: value.input }
}

export function inRange(value: unknown, field: NumberField): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= field.min && value <= field.max
}

export function validFields(fields: NumberField[] = [], data: Dictionary): boolean {
  return Object.keys(data).length === fields.length && fields.every((f) => inRange(data[f.key], f))
}

// 수량 하나만 보내면 기본 종류로 해석한다. 종류별 수량을 보낸 경우 빠진 종류는 0개다.
export function quantityCounts(
  field: Pick<NumberField, "key" | "min" | "max">, picker: QuantityPicker, input: Dictionary
) {
  const entries = Object.entries(input)
  const counts: Record<string, number> = {}
  let total = 0
  for (const [key, value] of entries) {
    const option = entries.length === 1 && key === field.key ? picker.initial : key
    if (!picker.options.includes(option) || !positive(value)) return undefined
    counts[option] = value
    total += value
  }
  return total >= field.min && total <= field.max ? counts : undefined
}

export function validateInput(info: Manifest, input: Dictionary, source: "id" | "dictionary") {
  if (source === "id") ensure(info.input === "none", "INVALID_INPUT")
  if (info.input === "text") {
    ensure(Object.keys(input).length === 1 && typeof input.text === "string" && input.text.trim(), "INVALID_INPUT")
  } else if (info.quantityPicker) {
    ensure(quantityCounts(info.inputFields![0], info.quantityPicker, input), "INVALID_INPUT")
  } else {
    ensure(validFields(info.inputFields, input), "INVALID_INPUT")
  }
}

const text = (value: unknown): value is string => typeof value === "string" && !!value.trim()
function unique<T>(values: T[]) {
  return new Set(values).size === values.length
}

function fields(value: unknown) {
  ensure(Array.isArray(value))
  for (const f of value) {
    ensure(
      record(f) &&
        text(f.key) &&
        /^[A-Za-z][A-Za-z0-9_]*$/.test(f.key) &&
        text(f.label) &&
        f.type === "number" &&
        typeof f.min === "number" &&
        typeof f.max === "number" &&
        Number.isFinite(f.min) &&
        Number.isFinite(f.max) &&
        f.min <= f.max
    )
    if (f.default !== undefined) ensure(inRange(f.default, f as unknown as NumberField))
  }
  ensure(unique(value.map((f) => f.key)))
}

export function validateManifest(m: unknown): asserts m is Manifest {
  ensure(
    record(m) &&
      isId(m.id) &&
      text(m.name) &&
      text(m.description) &&
      version(m.version) &&
      positive(m.api) &&
      version(m.minManager)
  )
  ensure(m.input === "none" || m.input === "text" || m.input === "dictionary")
  if (m.textDefault !== undefined) ensure(m.input === "text" && text(m.textDefault))
  if (m.input === "dictionary") {
    fields(m.inputFields)
    ensure(Array.isArray(m.inputFields) && m.inputFields.length > 0)
  } else ensure(m.inputFields === undefined)
  if (m.quantityPicker !== undefined) {
    const picker = m.quantityPicker
    ensure(Array.isArray(m.inputFields) && m.inputFields.length === 1 && m.launch === undefined)
    const field = m.inputFields[0]
    ensure(positive(field.min) && positive(field.max) && positive(field.default))
    ensure(record(picker) && Array.isArray(picker.options) && text(picker.action))
    ensure(picker.options.every(isId) && unique(picker.options) && !picker.options.includes(field.key))
    ensure(text(picker.initial) && picker.options.includes(picker.initial))
  }
  if (m.launch !== undefined) {
    ensure(m.launch === "copy-text" || m.launch === "battery-notification")
    if (m.launch === "copy-text") ensure(m.input === "text")
    if (m.launch === "battery-notification") {
      ensure(m.input === "dictionary" && Array.isArray(m.inputFields) && m.inputFields.length === 1)
      const field = m.inputFields[0]
      ensure(field.key === "batteryPercent" && field.min === 0 && field.max === 100)
    }
  }
  if (m.settingsFields !== undefined) fields(m.settingsFields)
  for (const array of [m.requiredApps, m.permissions, m.networkHosts]) {
    ensure(Array.isArray(array) && array.every(text) && unique(array))
  }
}

function artifact(value: unknown, name: string, extension = "js") {
  ensure(
    record(value) &&
      version(value.version) &&
      value.asset === `${name}-${value.version}.${extension}` &&
      positive(value.bytes) &&
      isHash(value.sha256) &&
      typeof value.changes === "string"
  )
}

export function validateModule(m: unknown): asserts m is ModuleInfo {
  validateManifest(m)
  ensure(m.id !== "manager")
  ensure(!("devICloudURL" in m) && (!("iCloudURL" in m) || validCloudLink(m.iCloudURL)))
  artifact(m, m.id)
}

export function validateRegistry(r: unknown): asserts r is Registry {
  ensure(record(r) && r.schema === 1 && positive(r.revision) && validTag(r.tag) && Array.isArray(r.modules))
  const manager = r.manager
  artifact(manager, "manager")
  ensure(
    record(manager) &&
      !("id" in manager) &&
      positive(manager.bootstrapApi) &&
      Array.isArray(manager.moduleApis) &&
      manager.moduleApis.length &&
      manager.moduleApis.every(positive) &&
      unique(manager.moduleApis)
  )
  for (const m of r.modules) validateModule(m)
  if (r.devUpdate !== undefined) {
    ensure(r.devUpdate === 1 && r.moduleBase === undefined && r.moduleFeed === undefined)
    ensure(r.revision > 1 && r.tag === "v0.0.1" && manager.version === "0.0.1" && manager.githubUpdates === 1)
    ensure(r.modules.every((m) => m.version === "0.0.1" && m.minManager === "0.0.1"))
  }
  const coreTemplate = r.coreTemplate
  if (coreTemplate !== undefined)
    ensure(r.devUpdate === 1 && record(coreTemplate) && isHash(coreTemplate.sha256) && positive(coreTemplate.bytes))
  if (r.moduleFeed !== undefined) {
    ensure(r.moduleFeed === 1 && r.moduleBase === undefined)
    ensure(Array.isArray(r.shortcuts) && r.shortcuts.some((item) => record(item) && item.kind === "template"))
  }
  ensure(unique(r.modules.map((m) => m.id)) && unique([manager.asset, ...r.modules.map((m) => m.asset)]))
  if (r.moduleBase !== undefined) {
    ensure(isHash(r.moduleBase) && r.tag === "v0.0.1" && r.revision > 1 && manager.version === "0.0.1")
    ensure(r.modules.every((m) => m.version === "0.0.1" && m.minManager === "0.0.1"))
  }
  if (r.shortcuts !== undefined || coreTemplate !== undefined) {
    ensure(Array.isArray(r.shortcuts))
    for (const item of r.shortcuts) {
      ensure(record(item) && isId(item.id) && text(item.name) && text(item.description))
      ensure(item.name === item.name.trim() && !/[\\/:\x00-\x1f]/.test(item.name) && item.name.length <= 80)
      ensure(
        typeof item.kind === "string" &&
          ["linked", "standalone", "helper", "launcher", "template"].includes(item.kind)
      )
      ensure((item.kind === "linked") === r.modules.some((m) => m.id === item.id))
      ensure(item.iCloudURL === undefined || validCloudLink(item.iCloudURL))
      artifact(item, item.id, "shortcut")
    }
    ensure(
      unique(r.shortcuts.map((s) => s.id)) && unique(r.shortcuts.map((s) => s.name.normalize("NFC").toLowerCase()))
    )
    ensure(r.shortcuts.filter((s) => s.kind === "helper").length <= 1)
    const templates = r.shortcuts.filter((s) => s.kind === "template")
    if (coreTemplate !== undefined) ensure(templates.length === 1)
    if (templates.length) {
      ensure(templates.length === 1 && !r.shortcuts.some((s) => s.kind === "linked"))
      for (const mod of r.modules) {
        ensure(mod.name === mod.name.trim() && !/[\\/:\x00-\x1f]/.test(mod.name) && mod.name.length <= 80)
      }
      ensure(unique([...r.modules, ...r.shortcuts].map((s) => s.name.normalize("NFC").toLowerCase())))
    }
  }
}

export function compatible(manager: ManagerInfo, mod: ModuleInfo) {
  ensure(
    manager.moduleApis.includes(mod.api) && compare(manager.version, mod.minManager) >= 0,
    "INCOMPATIBLE",
    `${mod.id}에 Manager ${mod.minManager} 이상과 모듈 API ${mod.api} 지원이 필요합니다.`
  )
}
