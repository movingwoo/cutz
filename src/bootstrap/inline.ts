import type { Platform } from "../core/contracts.ts"
import { describe, ensure } from "../core/errors.ts"
import { shortcuts } from "../platform/web.ts"
import { launch } from "../platform/launcher.ts"
import { dialogs } from "../platform/dialogs.ts"
import { deviceStore, keychain } from "../platform/storage.ts"
import { development } from "../platform/development.ts"
import { devUpdates } from "../platform/dev-updates.ts"
import { github } from "../platform/github.ts"
import { bootstrap } from "./index.ts"
import { verifier } from "./signature.ts"

declare const __DEV__: boolean
declare const __DEV_HASH__: string
declare const __UPDATE_BASES__: string[] | null
declare const __SAMPLE__: Record<string, string> | null
declare const __PUBLIC_KEY__: string
declare const __ORIGIN__: string

function platform(basic: boolean, menu?: string): Platform {
  // 개발 버전은 고정하되 서로 다른 목록의 설치 상태와 복구 파일은 섞지 않는다.
  const base = __DEV__ && __UPDATE_BASES__ ? [__DEV_HASH__, ...__UPDATE_BASES__].find(hash => {
    const store = deviceStore("CutzDev/" + hash)
    return store.read("state.json") || store.read("state.previous.json")
  }) ?? __DEV_HASH__ : __DEV_HASH__
  const folder = __DEV__ ? "CutzDev/" + base : "Cutz"
  const key = Data.fromBase64String(__PUBLIC_KEY__)
  ensure(key)
  const verify = verifier(new Uint8Array(key.getBytes()))
  const p: Platform = {
    bootstrapApi: 1,
    storage: deviceStore(folder),
    source: github(__ORIGIN__),
    origin: __UPDATE_BASES__ ? "https://github.com/movingwoo/cutz · 테스트판" : __ORIGIN__,
    ui: dialogs,
    uuid: () => UUID.string(),
    apiKey: (id) => keychain(folder, id),
    encode: (text) => new Uint8Array(Data.fromString(text).getBytes()),
    decode: (bytes) => {
      const text = Data.fromBytes(Array.from(bytes)).toRawString("UTF-8")
      ensure(text !== null)
      return text
    },
    ...(__DEV__ ? { moduleBase: base } : {}),
    verifySignature: verify,
  }
  if (__DEV__) {
    Object.assign(p, { source: development(p, base) })
    if (__UPDATE_BASES__) p.source.devUpdates = devUpdates(p, base === __DEV_HASH__ ? undefined : __SAMPLE__?.updates)
  }
  if (typeof Safari !== "undefined" && typeof DocumentPicker !== "undefined") {
    const web = !basic && menu !== "basic" && typeof WebView !== "undefined" && (!__DEV__ || menu === "web")
    const mode = menu === "tools" ? "tools" : web ? "web" : "basic"
    Object.assign(p, { shortcuts: shortcuts(p, mode) })
  }
  return p
}

export async function start(basic = false) {
  const query = args.queryParameters
  const p = platform(basic, query?.menu)
  if (args.shortcutParameter == null && query && Object.prototype.hasOwnProperty.call(query, "cutz")) {
    try {
      await launch(p, query)
    } catch (error) {
      await dialogs.show("Cutz", describe(error))
    }
  } else {
    const result = await bootstrap(args.shortcutParameter, p)
    if (result) Script.setShortcutOutput(result)
  }
  Script.complete()
}
