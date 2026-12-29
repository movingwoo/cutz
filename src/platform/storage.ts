import type { DeviceStore } from "../contracts/package.ts"
import { digest } from "../packages/crypto.ts"
import { ensure, stepError } from "../packages/errors.ts"
import { isId, validKey } from "../packages/format.ts"

export function safePath(path: string) {
  ensure(path.split("/").every((part) => /^[a-z0-9_-][a-z0-9._-]*$/i.test(part)))
  return path
}

export function deviceStore(rootName: string): DeviceStore {
  const fm = FileManager.local()
  const root = fm.joinPath(fm.libraryDirectory(), safePath(rootName))
  const native = (path: string) => fm.joinPath(root, safePath(path))
  function destination(path: string) {
    const full = native(path)
    const parent = full.slice(0, full.lastIndexOf("/"))
    if (!fm.fileExists(parent)) fm.createDirectory(parent, true)
    return full
  }
  function readFile(file: string) {
    if (!fm.fileExists(file)) return undefined
    const data = fm.read(file)
    ensure(data)
    return new Uint8Array(data.getBytes())
  }
  function read(path: string) {
    const file = native(path)
    // 두 이동 사이에 앱이 종료된 경우에는 원래 파일을 읽는다.
    return readFile(file) ?? readFile(file + ".swap")
  }
  function moveFile(src: string, dest: string) {
    const saved = dest + ".swap"
    const current = readFile(dest)
    if (!current && !fm.fileExists(saved)) {
      fm.move(src, dest)
      return
    }

    // 일부 기기에서 기존 목적지로 move하면 실패한다. 새 파일 검증까지 원본을 보관한다.
    const staged = readFile(src)
    ensure(staged)
    const expected = digest(staged)
    if (current) {
      if (fm.fileExists(saved)) fm.remove(saved)
      if (digest(current) === expected) {
        fm.remove(src)
        return
      }
      fm.move(dest, saved)
    }
    try {
      fm.move(src, dest)
      const written = readFile(dest)
      ensure(written && digest(written) === expected)
    } catch (error) {
      if (fm.fileExists(dest) && !fm.fileExists(src)) fm.move(dest, src)
      if (!fm.fileExists(dest)) fm.move(saved, dest)
      throw error
    }
    fm.remove(saved)
  }
  return {
    read,
    list(path) {
      const dir = native(path)
      return fm.fileExists(dir) ? fm.listContents(dir) : []
    },
    write(path, data) {
      fm.write(destination(path), Data.fromBytes(Array.from(data)))
    },
    copyIfAbsent(from, to) {
      const src = native(from)
      const dest = destination(to)
      try {
        fm.copy(src, dest)
        return true
      } catch (error) {
        if (fm.fileExists(dest)) return false
        throw error
      }
    },
    move(from, to) {
      try {
        moveFile(native(from), destination(to))
      } catch (error) {
        if (to === "state.json" || to === "state.previous.json") throw stepError(`${to} 교체`, error)
        throw error
      }
    },
    remove(path) {
      const target = native(path)
      if (fm.fileExists(target + ".swap")) fm.remove(target + ".swap")
      if (fm.fileExists(target)) fm.remove(target)
    },
    importVerified(path, expected) {
      const bytes = read(path)
      ensure(bytes && digest(bytes) === expected)
      return importModule(native(path))
    },
  }
}

export function keychain(root: string, id: string, name = "apiKey") {
  ensure(isId(id) && validKey(name))
  const key = `${root}.${id}.${name}`
  return {
    get: () => (Keychain.contains(key) ? Keychain.get(key) : undefined),
    set: (value: string) => Keychain.set(key, value),
    remove() {
      if (Keychain.contains(key)) Keychain.remove(key)
    },
  }
}
