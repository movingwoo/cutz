import type { Platform, Trust } from "../contracts/package.ts"
import { CutzError, ensure } from "./errors.ts"
import { digest } from "./crypto.ts"

export const LOCK = "state.lock"

export function parse(p: Trust, bytes: Uint8Array): unknown {
  try {
    const text = p.decode(bytes)
    ensure(digest(p.encode(text)) === digest(bytes))
    return JSON.parse(text)
  } catch {
    throw new CutzError("VERIFY_FAILED")
  }
}

export function readJson(p: Platform, path: string) {
  const bytes = p.storage.read(path)
  return bytes ? parse(p, bytes) : undefined
}

export function replace(p: Platform, path: string, data: Uint8Array) {
  const temp = path.slice(0, path.lastIndexOf("/") + 1) + `staging/${p.uuid()}`
  const staged = temp + "/item"
  const store = p.storage
  try {
    store.write(staged, data)
    const hash = digest(data)
    ensure(digest(store.read(staged)!) === hash)
    store.move(staged, path)
    ensure(digest(store.read(path)!) === hash)
  } finally {
    store.remove(temp)
  }
}

export function putJson(p: Platform, path: string, obj: unknown) {
  replace(p, path, p.encode(JSON.stringify(obj)))
}

// 잠금 안의 작업은 동기식이다. UI와 네트워크 처리는 잠금 밖에서 끝낸다.
export function locked<T>(p: Platform, work: (assertOwner: () => void) => T, root = ""): T {
  const store = p.storage
  const operationId = p.uuid()
  const dir = `${root}staging/${operationId}`
  const lockPath = root + LOCK
  const token = p.encode(JSON.stringify({ operationId, time: new Date().toISOString() }))
  function owned() {
    const lock = store.read(lockPath)
    return lock && digest(lock) === digest(token)
  }
  const assertOwner = () => ensure(owned(), "BUSY")
  let acquired = false
  try {
    store.write(dir + "/lock", token)
    acquired = store.copyIfAbsent(dir + "/lock", lockPath)
    ensure(acquired, "BUSY")
    assertOwner()
    return work(assertOwner)
  } finally {
    if (acquired && owned()) store.remove(lockPath)
    store.remove(dir)
  }
}
