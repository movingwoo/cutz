import type { Descriptor, Platform, Ref, Signed, Target, Trust, Verified } from "../contracts/package.ts"
import type { InstalledSpec } from "../contracts/module.ts"
import type { ManagerMain } from "../contracts/manager.ts"
import { dictionary, record } from "../sdk/validation.ts"
import { compare, compatible, isUUID, pathFor, validateDescriptor } from "./format.ts"
import { digest, verifyFile } from "./crypto.ts"
import { ensure } from "./errors.ts"
import { parse } from "./io.ts"

export function verify(p: Trust, target: Target, raw: Signed): Verified {
  ensure(raw.signature.length === 64 && p.verifySignature(raw.bytes, raw.signature))
  const d = parse(p, raw.bytes)
  validateDescriptor(d)
  ensure(d.channel === p.channel && d.manifest.id === target.id && d.manifest.kind === target.kind)
  compatible(d)
  return { ...raw, hash: digest(raw.bytes), descriptor: d }
}

export function readSigned(p: Platform, dir: string): Signed {
  const bytes = p.storage.read(dir + "descriptor.json")
  const signature = p.storage.read(dir + "descriptor.sig")
  ensure(bytes && signature)
  return { bytes, signature }
}

export function sameExecution(a: Descriptor, b: Descriptor) {
  return (
    a.sha256 === b.sha256 &&
    a.bytes === b.bytes &&
    a.hasSettings === b.hasSettings &&
    JSON.stringify(a.manifest) === JSON.stringify(b.manifest)
  )
}
export const sameShortcut = (a: Descriptor["shortcut"], b: Descriptor["shortcut"]) =>
  JSON.stringify(a) === JSON.stringify(b)

export function checkAdvance(old: Verified, next: Verified) {
  if (old.hash === next.hash) return
  const a = old.descriptor,
    b = next.descriptor
  ensure(a.channel === b.channel && a.manifest.id === b.manifest.id && b.revision > a.revision)
  if (a.channel === "release") {
    if (!sameExecution(a, b)) ensure(compare(b.manifest.version, a.manifest.version) > 0)
    if (a.shortcut && !sameShortcut(a.shortcut, b.shortcut))
      ensure(b.shortcut && compare(b.shortcut.version, a.shortcut.version) > 0)
  }
}

export function installDir(target: Target, ref: Ref) {
  ensure(isUUID(ref.installId))
  return pathFor(target) + "installs/" + ref.installId + "/"
}

export function installed(p: Platform, t: Target, ref: Ref) {
  const dir = installDir(t, ref)
  const signed = verify(p, t, readSigned(p, dir))
  const d = signed.descriptor
  ensure(
    ref.descriptorHash === signed.hash &&
      d.revision === ref.revision &&
      ref.version === d.manifest.version &&
      ref.sha256 === d.sha256,
  )
  verifyFile(p.storage.read(dir + "index.js"), d)
  return signed
}
export function settings(p: Platform, t: Target, ref: Pick<Ref, "settingsId" | "settingsHash">) {
  if (!ref.settingsId) {
    ensure(!ref.settingsHash)
    return {}
  }
  ensure(isUUID(ref.settingsId))
  const bytes = p.storage.read(pathFor(t) + "settings/" + ref.settingsId + ".json")
  ensure(bytes && digest(bytes) === ref.settingsHash)
  const values = parse(p, bytes)
  ensure(dictionary(values))
  return values
}
export function checkExports(value: unknown, d: Pick<Descriptor, "manifest" | "hasSettings">) {
  ensure(record(value))
  if (d.manifest.kind === "manager") {
    ensure(typeof value.main === "function" && Object.keys(value).length === 1)
    return { main: value.main as ManagerMain }
  }
  ensure(
    d.manifest.kind === "module" &&
      typeof value.validate === "function" &&
      typeof value.run === "function" &&
      typeof value.interactive === "function",
  )
  ensure(d.hasSettings ? typeof value.settings === "function" : value.settings === undefined)
  ensure(Object.keys(value).every((k) => ["validate", "run", "settings", "interactive"].includes(k)))
  return { spec: value as InstalledSpec }
}
export function load(p: Platform, t: Target, ref: Ref) {
  const signed = installed(p, t, ref)
  const values = settings(p, t, ref)
  const exports = p.storage.importVerified(installDir(t, ref) + "index.js", ref.sha256)
  return { ...checkExports(exports, signed.descriptor), signed, values }
}
