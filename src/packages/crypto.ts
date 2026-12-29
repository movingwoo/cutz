import { sha256 } from "@noble/hashes/sha2.js"
import { bytesToHex } from "@noble/hashes/utils.js"
import type { Artifact } from "../contracts/package.ts"
import { ensure } from "./errors.ts"

export function digest(bytes: Uint8Array): string {
  return bytesToHex(sha256(bytes))
}

export function verifyFile(data: Uint8Array | undefined, item: Artifact): asserts data is Uint8Array {
  ensure(data && data.length === item.bytes && digest(data) === item.sha256)
}
