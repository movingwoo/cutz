import type { Manifest, Platform, State } from "../contracts/package.ts"
import type { RunContext } from "../contracts/module.ts"
import type { Dictionary, Json } from "../contracts/request.ts"
import { ensure } from "../packages/errors.ts"
import { pathFor, validKey } from "../packages/format.ts"
import { expectState, transaction } from "../packages/state.ts"
import { putJson, readJson } from "../packages/io.ts"
import { isJson } from "../sdk/validation.ts"

export function immutable<T extends Json>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const item of Object.values(value)) immutable(item)
    Object.freeze(value)
  }
  return value
}
export function runContext(p: Platform, m: Manifest, state: State, settings: Dictionary): RunContext {
  const { id, permissions } = m
  const ctx: { -readonly [K in keyof RunContext]: RunContext[K] } = { id, settings, random: () => Math.random() }
  function access<T>(work: () => T) {
    return transaction(p, m, (tx) => {
      expectState(tx.state, state)
      return work()
    })
  }
  if (permissions.includes("store")) {
    const path = (key: string) => {
      ensure(validKey(key), "PERMISSION_DENIED")
      return pathFor(m) + "data/" + key + ".json"
    }
    ctx.store = {
      async read(key) {
        const value = access(() => readJson(p, path(key)))
        ensure(value === undefined || isJson(value))
        return value
      },
      async write(key, value) {
        ensure(isJson(value), "INVALID_INPUT")
        access(() => putJson(p, path(key), value))
      },
    }
  }
  if (permissions.some((k) => k.startsWith("secret:"))) {
    ensure(typeof p.key === "function", "PERMISSION_DENIED")
    ctx.secrets = {
      get(name) {
        ensure(validKey(name) && permissions.includes("secret:" + name), "PERMISSION_DENIED")
        return access(() => p.key(id, name).get())
      },
    }
  }
  if (permissions.includes("network")) {
    const fetch = p.fetchJson
    ensure(fetch, "PERMISSION_DENIED")
    ctx.network = {
      async get(url) {
        const host = /^https:\/\/([a-zA-Z0-9.-]+)(?:[/?#]|$)/.exec(url)?.[1].toLowerCase()
        ensure(host && !/[\s\\]/.test(url) && m.networkHosts.includes(host), "PERMISSION_DENIED")
        const value = await fetch(url)
        ensure(isJson(value), "RUN_FAILED")
        return value
      },
    }
  }
  return Object.freeze(ctx)
}
