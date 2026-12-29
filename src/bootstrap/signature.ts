import { ed25519 } from "@noble/curves/ed25519.js"

export function verifier(publicKey: Uint8Array) {
  return (bytes: Uint8Array, signature: Uint8Array) => {
    if (publicKey.length !== 32 || signature.length !== 64) return false
    try {
      return ed25519.verify(signature, bytes, publicKey, { zip215: false })
    } catch {
      return false
    }
  }
}
