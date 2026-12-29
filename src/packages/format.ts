import { HOST_API, type Manifest, type Target, type Descriptor, type Shortcut } from "../contracts/package.ts"
import { exact, record } from "../sdk/validation.ts"
import { ensure } from "./errors.ts"

const reserved = ["manager", "host", "cutz-manager", "cutz-inventory", "cutz-module"]
export const isId = (v: unknown): v is string =>
  typeof v === "string" && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(v) && !reserved.includes(v)
export const isHash = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{64}$/.test(v)
export const isUUID = (v: unknown): v is string =>
  typeof v === "string" && /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(v)
export const positive = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) > 0
export const version = (v: unknown): v is string =>
  typeof v === "string" &&
  /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(v) &&
  v.split(".").every((n) => Number.isSafeInteger(Number(n)))
export const validCloudLink = (v: unknown): v is string =>
  typeof v === "string" && /^https:\/\/www\.icloud\.com\/shortcuts\/[a-f0-9]{32}$/i.test(v)
export const validKey = (k: unknown): k is string => typeof k === "string" && /^[a-z0-9_-]{1,64}$/i.test(k)
export const validHost = (host: string) =>
  host.length <= 253 && host.split(".").every((v) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(v))
export function compare(a: string, b: string) {
  ensure(version(a) && version(b))
  const x = a.split(".").map(Number),
    y = b.split(".").map(Number)
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
}
export function pathFor(t: Target): string {
  if (t.kind === "module") {
    ensure(isId(t.id))
    return "modules/" + t.id + "/"
  }
  ensure((t.kind === "host" || t.kind === "manager") && t.id === t.kind)
  return t.kind + "/"
}
const text = (v: unknown): v is string => typeof v === "string" && !!v.trim()
function strings(v: unknown): v is string[] {
  return Array.isArray(v) && v.every(text) && new Set(v).size === v.length
}
export function validateManifest(m: unknown): asserts m is Manifest {
  ensure(
    record(m) &&
      exact(m, [
        "kind",
        "id",
        "name",
        "description",
        "changes",
        "hostApi",
        "version",
        "requiredApps",
        "permissions",
        "networkHosts",
      ]),
  )
  ensure(text(m.name) && text(m.description) && text(m.changes) && version(m.version) && positive(m.hostApi))
  ensure(strings(m.requiredApps) && strings(m.permissions) && strings(m.networkHosts))
  ensure(
    m.permissions.every(
      (k) => k === "store" || k === "network" || (k.startsWith("secret:") && validKey(k.slice(7))),
    ),
  )
  ensure(m.networkHosts.every(validHost) && m.permissions.includes("network") === m.networkHosts.length > 0)
  if (m.kind === "module") {
    ensure(
      isId(m.id) &&
        /^Cutz (?!Cutz(?: |$))\S/.test(m.name) &&
        m.name.trim() === m.name &&
        m.name.length <= 80 &&
        !/[\\/:\x00-\x1f]/.test(m.name),
    )
    ensure(!["cutz manager", "cutz 목록 확인", "cutz 모듈"].includes(m.name.normalize("NFC").toLowerCase()))
  } else ensure((m.kind === "manager" || m.kind === "host") && m.id === m.kind)
}
export function validateShortcut(v: unknown): asserts v is Shortcut {
  ensure(
    record(v) &&
      exact(v, ["id", "name", "version", "iCloudURL", "sha256"]) &&
      isId(v.id) &&
      text(v.name) &&
      version(v.version) &&
      validCloudLink(v.iCloudURL) &&
      isHash(v.sha256),
  )
}
export function validateDescriptor(d: unknown): asserts d is Descriptor {
  ensure(record(d) && d.schema === 2 && (d.channel === "dev" || d.channel === "release"))
  const keys = ["schema", "channel", "revision", "manifest", "hasSettings", "bytes", "sha256"]
  if (d.shortcut !== undefined) keys.push("shortcut")
  ensure(
    exact(d, keys) &&
      positive(d.revision) &&
      positive(d.bytes) &&
      isHash(d.sha256) &&
      typeof d.hasSettings === "boolean",
  )
  validateManifest(d.manifest)
  if (d.manifest.kind !== "module") ensure(!d.shortcut && !d.hasSettings)
  if (d.channel === "dev") ensure(d.manifest.version === "0.0.1")
  if (d.shortcut !== undefined) {
    validateShortcut(d.shortcut)
    ensure(d.shortcut.id === d.manifest.id && d.shortcut.name === d.manifest.name)
  }
}
export function compatible(d: Descriptor) {
  ensure(d.manifest.hostApi === HOST_API, "INCOMPATIBLE")
}
