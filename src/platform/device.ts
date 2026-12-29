import type { Channel, Platform } from "../contracts/package.ts"
import { ensure } from "../packages/errors.ts"
import { verifier } from "./signature.ts"
import { deviceStore, keychain } from "./storage.ts"
import { download } from "./transport.ts"

export function device(channel: Channel, publicKey: string, repository: string): Platform {
  const root = "Cutz/" + channel
  const key = Data.fromBase64String(publicKey)
  ensure(key)
  return {
    channel,
    repository,
    storage: deviceStore(root),
    uuid: () => UUID.string(),
    verifySignature: verifier(new Uint8Array(key.getBytes())),
    encode: (text) => new Uint8Array(Data.fromString(text).getBytes()),
    decode: (data) => {
      const value = Data.fromBytes(Array.from(data)).toRawString("UTF-8")
      ensure(value !== null)
      return value
    },
    key: (id, name) => keychain("Cutz." + channel, id, name),
    async fetchJson(url) {
      const text = (await download(url)).toRawString("UTF-8")
      ensure(text !== null, "RUN_FAILED")
      return JSON.parse(text)
    },
  }
}
