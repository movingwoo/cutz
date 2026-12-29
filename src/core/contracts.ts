export type Json = null | boolean | number | string | Json[] | Dictionary
export type Dictionary = { [key: string]: Json }
export type ManageRequest = { kind: "manage" }
export type RunRequest = { kind: "run"; id: string; input: Dictionary; source: "id" | "dictionary" }
export type ManagerRequest = ManageRequest | RunRequest
export type ErrorCode =
  | "INVALID_INPUT"
  | "SETUP_REQUIRED"
  | "VERIFY_FAILED"
  | "INCOMPATIBLE"
  | "NOT_INSTALLED"
  | "BUSY"
  | "RUN_FAILED"
export type RunResult =
  | { ok: true; id: string; version: string; data: Dictionary }
  | { ok: false; id?: string; error: { code: ErrorCode; message: string } }
export type LogEntry = {
  time: string
  id: string
  version?: string
  ok: boolean
  code?: ErrorCode
}

export interface NumberField {
  type: "number"
  key: string
  label: string
  min: number
  max: number
  default?: number
}

export interface QuantityPicker {
  options: string[]
  initial: string
  action: string
}
export interface QuantityPrompt {
  title: string
  field: NumberField
  picker: QuantityPicker
}
export interface QuantitySelection {
  input: Dictionary
  show(title: string, message: string, image?: ResultImage): Promise<"repeat" | void>
}

export interface Manifest {
  id: string
  name: string
  description: string
  version: string
  api: number
  minManager: string
  input: "none" | "text" | "dictionary"
  textDefault?: string
  launch?: "copy-text" | "battery-notification"
  inputFields?: NumberField[]
  quantityPicker?: QuantityPicker
  settingsFields?: NumberField[]
  requiredApps: string[]
  permissions: string[]
  networkHosts: string[]
}
export interface Artifact {
  asset: string
  bytes: number
  sha256: string
  changes: string
}
export type ManagerInfo = Artifact & { version: string; bootstrapApi: number; moduleApis: number[]; githubUpdates?: 1 }
export type ModuleInfo = Artifact & Manifest & { iCloudURL?: string }
export type ShortcutInfo = Artifact & {
  id: string
  name: string
  kind: "standalone" | "linked" | "helper" | "launcher" | "template"
  description: string
  version: string
  iCloudURL?: string
}
export type ShortcutFile = Pick<ShortcutInfo, "version" | "sha256"> & { revision: number; moduleRef?: string }
export interface ShortcutReceipt {
  current?: ShortcutFile
  previous?: ShortcutFile
  pending?: ShortcutFile
  found?: boolean
}
export interface Registry {
  schema: 1
  moduleBase?: string
  moduleFeed?: 1
  devUpdate?: 1
  coreTemplate?: Pick<Artifact, "sha256" | "bytes">
  revision: number
  tag: string
  manager: ManagerInfo
  modules: ModuleInfo[]
  shortcuts?: ShortcutInfo[]
}
export interface SignedRegistry {
  registry: Uint8Array
  signature: Uint8Array
}
export interface ModuleSource {
  list(): Promise<{ id: string; key: string; read(): Promise<SignedRegistry> }[]>
  readAsset(asset: string): Promise<Uint8Array>
}
export type ModuleIndex = Record<string, { key: string; sha256: string; version: string }>
export interface ReleaseSource {
  modules?: ModuleSource
  devUpdates?: {
    bundledRegistry?(): SignedRegistry
    readRegistry(): Promise<SignedRegistry>
    readAsset(tag: string, item: Artifact): Promise<Uint8Array>
  }
  readRegistry(): Promise<SignedRegistry>
  baseRegistry?(tag: string): Uint8Array
  readAsset(tag: string, asset: string, sha256?: string): Promise<Uint8Array>
}

export type InstalledFile = { version: string; revision: number; installId: string; sha256: string; moduleRef?: string }
export type InstalledModule = InstalledFile & { settingsId?: string }
export type Versions<T> = { current: T; previous?: T }
export interface InstallState {
  schema: 1
  generation: number
  latestVerified: { revision: number; sha256: string } | null
  moduleIndex?: ModuleIndex
  manager: Versions<InstalledFile> | null
  modules: Record<string, Versions<InstalledModule>>
  retainedSettings: Record<string, string>
  shortcuts?: Record<string, ShortcutReceipt>
}
export interface PendingDelete {
  id: string
  installId: string
  generation: number
  deleteSettings: boolean
  deleteSecrets: boolean
}

export interface DeviceStore {
  read(path: string): Uint8Array | undefined
  list(path: string): string[]
  write(path: string, bytes: Uint8Array): void
  copyIfAbsent(from: string, to: string): boolean
  move(from: string, to: string): void
  remove(path: string): void
  importVerified(path: string, expectedSHA256: string): unknown
}
export interface Dialogs {
  choose(title: string, message: string, actions: string[]): Promise<number>
  confirm(title: string, message: string, action: string, destructive?: boolean): Promise<boolean>
  show(title: string, message: string, image?: ResultImage): Promise<void>
  number(title: string, field: NumberField, value?: number): Promise<number | undefined>
  quantities?(prompt: QuantityPrompt): Promise<QuantitySelection | undefined>
  multiline(title: string, initial?: string): Promise<string | undefined>
}
export interface Dashboard {
  ui: Dialogs
  next(model: unknown, menu?: (ui: Dialogs, model: unknown, toolsOnly: boolean) => Promise<unknown>): Promise<unknown>
  finish(message: string): Promise<void>
  closed: boolean
}
export interface Shortcuts {
  present(html: string): Promise<Dashboard>
  open(url: string): void
  save(name: string, bytes: Uint8Array): Promise<boolean>
  copyModuleID(id: string): void
  inventory(helperName: string, names: string[]): Promise<string[]>
}
export interface ApiKey {
  get(): string | undefined
  set(value: string): void
  remove(): void
}
export interface Platform {
  readonly bootstrapApi: 1
  readonly storage: DeviceStore
  readonly source: ReleaseSource
  readonly origin: string
  readonly ui: Dialogs
  readonly shortcuts?: Shortcuts
  uuid(): string
  encode(text: string): Uint8Array
  decode(bytes: Uint8Array): string
  apiKey(id: string): ApiKey
  verifySignature(registry: Uint8Array, signature: Uint8Array): boolean
  importReleases?(): Promise<boolean>
  importModules?(): Promise<void>
  readonly moduleBase?: string
}
export interface ManagerServices extends Platform {
  readonly loadedManager: InstalledFile
  recoverManager(): Promise<"cancelled" | "restart">
}
export interface ManagerMain {
  (request: ManageRequest, services: ManagerServices): Promise<void>
  (request: RunRequest, services: ManagerServices): Promise<RunResult>
}
export type ResultImage = ({ jpeg: string } | { svg: string; animation?: string }) & {
  css?: string
  hideTitle?: boolean
  repeat?: { label: string; delayMs: number }
}
export interface AutomationContext {
  settings: Dictionary
  apiKey: ApiKey
  setImage?(image: ResultImage): void
}
export interface Automation {
  run(input: Dictionary, context: AutomationContext): Dictionary | Promise<Dictionary>
}
