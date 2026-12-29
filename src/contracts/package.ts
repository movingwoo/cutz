export const HOST_API = 2
export type Channel = "dev" | "release"
export type Kind = "host" | "manager" | "module"
export type Target = { id: string; kind: Kind }
export type Manifest = Target & {
  name: string
  description: string
  version: string
  hostApi: number
  changes: string
  requiredApps: string[]
  permissions: string[]
  networkHosts: string[]
}
export type Artifact = { bytes: number; sha256: string }
export type Shortcut = { id: string; name: string; version: string; iCloudURL: string; sha256: string }
export type Descriptor = Artifact & {
  schema: 2
  channel: Channel
  revision: number
  manifest: Manifest
  hasSettings: boolean
  shortcut?: Shortcut
}
export type Signed = { bytes: Uint8Array; signature: Uint8Array }
export type Verified = Signed & { hash: string; descriptor: Descriptor }
export type Ref = {
  version: string
  revision: number
  installId: string
  descriptorHash: string
  sha256: string
  settingsId?: string
  settingsHash?: string
}
export type State = {
  generation: number
  current?: Ref
  previous?: Ref
  retained?: Pick<Ref, "settingsId" | "settingsHash">
}
export interface DeviceStore {
  read(path: string): Uint8Array | undefined
  list(path: string): string[]
  write(path: string, data: Uint8Array): void
  copyIfAbsent(from: string, to: string): boolean
  move(from: string, to: string): void
  remove(path: string): void
  importVerified(path: string, expected: string): unknown
}
export interface Trust {
  channel: Channel
  verifySignature(data: Uint8Array, signature: Uint8Array): boolean
  decode(data: Uint8Array): string
  encode(text: string): Uint8Array
}
export interface Platform extends Trust {
  storage: DeviceStore
  uuid(): string
  repository: string
  key(
    id: string,
    name: string,
  ): {
    get(): string | undefined
    set(value: string): void
    remove(): void
  }
  fetchJson?(url: string): Promise<unknown>
}
export const MANAGER: Target = { kind: "manager", id: "manager" }
export const moduleTarget = (id: string): Target => ({ kind: "module", id })
