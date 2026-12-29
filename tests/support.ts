import { randomUUID } from "node:crypto"
import { runInNewContext } from "node:vm"
import { publicBase64, temporaryKey, trust, json, signedBytes } from "../scripts/pipeline.ts"
import {
  type Descriptor,
  type Platform,
  type Target,
  type DeviceStore,
  type Manifest,
  MANAGER,
} from "../src/contracts/package.ts"
import { digest } from "../src/packages/crypto.ts"
import { verify } from "../src/packages/verify.ts"
import { activate, remember, stage } from "../src/packages/activate.ts"
import { transaction } from "../src/packages/state.ts"
import { safePath } from "../src/platform/storage.ts"
import { definitions, sample, fixtureManifest } from "./fixtures/modules.ts"

export const key = temporaryKey()
export const pub = publicBase64(key)
export const bytes = (s: string) => new Uint8Array(Buffer.from(s))
export const text = (data: Uint8Array) => Buffer.from(data).toString("utf8")
export function signed(d: Descriptor) {
  const data = bytes(json(d))
  return { bytes: data, signature: signedBytes(data, key) }
}
export function fixture(t: Target = sample, revision = 1, source?: string, extra: Partial<Manifest> = {}) {
  const code = bytes(
    (source ?? (t.kind === "manager" ? definitions.main : definitions.simple)) + "\n// " + revision,
  )
  const manifest = { ...fixtureManifest(t), ...extra }
  const descriptor: Descriptor = {
    schema: 2,
    channel: "dev",
    revision,
    manifest,
    hasSettings: text(code).includes("settings:"),
    sha256: digest(code),
    bytes: code.length,
  }
  const candidate = verify(trust(pub, "dev"), t, signed(descriptor))
  return { candidate, code, t }
}
export function device() {
  const files = new Map<string, Uint8Array>()
  const secrets = new Map<string, string>()
  const imports: string[] = [],
    reads: string[] = []
  const globals: Record<string, unknown> = {}
  const storage: DeviceStore = {
    read(path) {
      reads.push(path)
      return files.get(safePath(path))?.slice()
    },
    list(dir) {
      reads.push(dir)
      return [
        ...new Set(
          [...files.keys()]
            .filter((f) => f.startsWith(dir + "/"))
            .map((f) => f.slice(dir.length + 1).split("/")[0]),
        ),
      ]
    },
    write(path, data) {
      files.set(safePath(path), data.slice())
    },
    copyIfAbsent(from, to) {
      if (files.has(to)) return false
      storage.write(to, files.get(from)!)
      return true
    },
    move(from, to) {
      storage.write(to, files.get(from)!)
      files.delete(from)
    },
    remove(path) {
      for (const key of files.keys()) if (key === path || key.startsWith(path + "/")) files.delete(key)
    },
    importVerified(path, hash) {
      const body = storage.read(path)!
      if (digest(body) !== hash) throw Error("wrong hash")
      imports.push(path)
      const module = { exports: {} }
      runInNewContext(text(body), { module, ...globals }, { timeout: 2000 })
      return module.exports
    },
  }
  const p: Platform = {
    ...trust(pub, "dev"),
    storage,
    uuid: randomUUID,
    repository: "",
    key(id, name) {
      const k = id + "/" + name
      return { get: () => secrets.get(k), set: (v) => secrets.set(k, v), remove: () => secrets.delete(k) }
    },
  }
  function state(t: Target = sample) {
    return transaction(p, t, (tx) => tx.state)
  }
  function install(item = fixture()) {
    const { t, candidate, code } = item
    const before = state(t)
    transaction(p, t, () => remember(p, t, candidate))
    const dir = stage(p, t, candidate, code)
    try {
      return transaction(p, t, (tx) => activate(p, t, tx, before, candidate, dir))
    } finally {
      storage.remove(dir.slice(0, -1))
    }
  }
  function snapshot(prefix: string) {
    return [...files]
      .filter(([k]) => k.startsWith(prefix))
      .map(([k, v]) => k + " " + digest(v))
      .sort()
  }
  return { p, files, imports, reads, globals, storage, install, state, snapshot, secrets }
}
