import assert from "node:assert/strict"
import { randomUUID, sign } from "node:crypto"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { runInNewContext } from "node:vm"
import { makeRelease, publicBase64, temporaryKey } from "../scripts/pipeline.ts"
import { testSources } from "./fixtures/modules.ts"
import { verifier } from "../src/bootstrap/signature.ts"
import { bootstrap } from "../src/bootstrap/index.ts"
import { main } from "../src/manager/index.ts"
import { currentState } from "../src/core/state.ts"
import { digest } from "../src/core/crypto.ts"
import { safePath } from "../src/platform/storage.ts"
import type { DeviceStore, ManagerServices, Platform, Registry, RunResult } from "../src/core/contracts.ts"

export const bytes = (s: string) => new TextEncoder().encode(s)
export const text = (b: Uint8Array) => new TextDecoder("utf-8", { fatal: true }).decode(b)
export const key = temporaryKey()
export const pub = publicBase64(key)
export const verify = verifier(Buffer.from(pub, "base64"))
export const textID = "test-text"
export const valueID = "test-value"
export const request = { schema: 1, op: "run", id: textID, input: { text: "하나\n둘" } }
export const valueRequest = (batteryPercent: number) => ({
  schema: 1,
  op: "run",
  id: valueID,
  input: { batteryPercent },
})

export async function fixtures() {
  const dir = await mkdtemp(join(tmpdir(), "cutz-"))
  try {
    const files = new Map<string, Uint8Array>()
    const registries: Registry[] = []
    for (const fixture of [
      { version: "0.1.1", revision: 1 },
      { version: "0.1.2", revision: 2 },
    ]) {
      const path = join(dir, fixture.version)
      const moduleRoot = await testSources(dir, fixture.revision)
      const data = await makeRelease({ key, dir: path, mode: "fixture", moduleRoot, ...fixture })
      // 인수 시험의 두 모듈 순서는 실제 배포 목록의 다른 모듈과 독립적이다.
      data.modules = [textID, valueID].map((id) => data.modules.find((m) => m.id === id)!)
      registries.push(data)
      for (const item of [data.manager, ...data.modules]) {
        files.set(data.tag + "/" + item.asset, new Uint8Array(await readFile(join(path, item.asset))))
      }
    }
    return { first: registries[0], second: registries[1], files }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

export function device(sample: Awaited<ReturnType<typeof fixtures>>) {
  const files = new Map<string, Uint8Array>()
  const apiKeys = new Map<string, string>()
  const dialogs: string[] = []
  const choices: number[] = []
  const confirmations: boolean[] = []
  const numbers: (number | undefined)[] = []
  const calls: string[] = []
  const assets = new Map(sample.files)
  const feed = { data: structuredClone(sample.first), offline: false, badSignatures: 0, damaged: false }
  const store: DeviceStore = {
    read(path) {
      return files.get(safePath(path))?.slice()
    },
    write(path, data) {
      files.set(safePath(path), data.slice())
    },
    remove(path) {
      for (const f of files.keys()) if (f === path || f.startsWith(path + "/")) files.delete(f)
    },
    list(path) {
      return [
        ...new Set(
          [...files.keys()]
            .filter((f) => f.startsWith(path + "/"))
            .map((f) => f.slice(path.length + 1).split("/")[0])
        ),
      ]
    },
    move(from, to) {
      const data = files.get(from)
      assert.ok(data)
      files.set(safePath(to), data)
      files.delete(from)
    },
    copyIfAbsent(from, to) {
      if (files.has(to)) return false
      files.set(to, files.get(from)!.slice())
      return true
    },
    importVerified(path, expected) {
      const file = store.read(path)!
      assert.equal(digest(file), expected)
      const module = { exports: {} }
      runInNewContext(text(file), { module, exports: module.exports }, { timeout: 3000 })
      return module.exports
    },
  }
  const p: Platform = {
    bootstrapApi: 1,
    origin: "Cutz Core",
    storage: store,
    uuid: randomUUID,
    encode: bytes,
    decode: text,
    verifySignature: verify,
    apiKey(id) {
      return {
        get: () => apiKeys.get(id),
        set: (v) => apiKeys.set(id, v),
        remove: () => {
          apiKeys.delete(id)
        },
      }
    },
    ui: {
      async choose(title, message, labels) {
        dialogs.push([title, message, ...labels].join(" "))
        return choices.shift() ?? -1
      },
      async confirm(title, message) {
        dialogs.push(title + " " + message)
        return confirmations.shift() ?? true
      },
      async number(title, field, value) {
        dialogs.push(title + " " + field.key)
        return numbers.length ? numbers.shift() : value
      },
      async multiline(title) {
        dialogs.push(title)
        return request.input.text
      },
      async show(title, message) {
        dialogs.push(title + " " + message)
      },
    },
    source: {
      async readRegistry() {
        calls.push("registry")
        if (feed.offline) throw Error("offline")
        const registry = bytes(JSON.stringify(feed.data))
        const signature = new Uint8Array(sign(null, registry, key))
        if (feed.badSignatures > 0) {
          feed.badSignatures--
          signature[1] ^= 1
        }
        return { registry, signature }
      },
      async readAsset(tag, asset) {
        calls.push(tag + "/" + asset)
        if (feed.offline) throw Error("offline")
        const file = assets.get(tag + "/" + asset)!.slice()
        if (feed.damaged) file[0] ^= 1
        return file
      },
    },
  }
  function services(): ManagerServices {
    return { ...p, loadedManager: currentState(p).manager!.current, recoverManager: async () => "cancelled" }
  }
  async function manage(...menu: number[]) {
    choices.push(...menu)
    const result = await bootstrap(undefined, p)
    assert.equal(result, undefined)
    assert.equal(choices.length, 0, dialogs.slice(-3).join("\n"))
  }
  async function run(input: unknown = request) {
    const count = dialogs.length
    const out = await bootstrap(input, p)
    assert.ok(out)
    assert.equal(dialogs.length, count, "실행 요청 중 UI 호출 금지")
    return JSON.parse(JSON.stringify(out)) as RunResult
  }
  async function code(input: unknown, expected: string) {
    const output = await run(input)
    assert.ok(!output.ok, JSON.stringify(output))
    assert.equal(output.error.code, expected)
  }
  async function local(input = request.input) {
    return main({ kind: "run", id: textID, source: "dictionary", input }, services())
  }
  return {
    p,
    store,
    files,
    dialogs,
    choices,
    confirmations,
    numbers,
    calls,
    feed,
    assets,
    services,
    manage,
    run,
    code,
    local,
    state: () => currentState(p),
  }
}
