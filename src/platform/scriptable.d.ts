declare class Data {
  static fromBytes(bytes: number[]): Data
  static fromString(text: string): Data
  static fromBase64String(base64: string): Data | null
  getBytes(): number[]
  toRawString(encoding: string): string | null
}
declare class FileManager {
  static local(): FileManager
  static iCloud(): FileManager
  libraryDirectory(): string
  documentsDirectory(): string
  joinPath(left: string, right: string): string
  fileExists(path: string): boolean
  isFileDownloaded(path: string): boolean
  createDirectory(path: string, intermediate: boolean): void
  read(path: string): Data | null
  write(path: string, data: Data): void
  listContents(path: string): string[]
  remove(path: string): void
  move(from: string, to: string): void
  copy(from: string, to: string): void
  downloadFileFromiCloud(path: string): Promise<void>
}
declare class Alert {
  title: string
  message: string
  addAction(label: string): void
  addDestructiveAction(label: string): void
  addCancelAction(label: string): void
  addTextField(placeholder: string, value: string): unknown
  addSecureTextField(placeholder: string, value: string): unknown
  textFieldValue(index: number): string
  presentAlert(): Promise<number>
  presentSheet(): Promise<number>
}
declare class UITable {
  showSeparators: boolean
  addRow(row: UITableRow): void
  removeAllRows(): void
  reload(): void
  present(fullscreen?: boolean): Promise<void>
}
declare class UITableRow {
  height: number
  addText(title: string, subtitle?: string): UITableCell
  addButton(title: string): UITableCell
}
declare class UITableCell {
  widthWeight: number
  dismissOnTap: boolean
  onTap: () => void
  centerAligned(): void
}
declare class WebView {
  shouldAllowRequest: (request: { url: string }) => boolean
  loadHTML(source: string): Promise<void>
  present(fullscreen?: boolean): Promise<void>
  evaluateJavaScript(script: string, useCallback: boolean): Promise<unknown>
}
declare class Timer {
  static schedule(milliseconds: number, repeats: boolean, callback: () => void): Timer
  invalidate(): void
}
declare const Keychain: {
  contains(key: string): boolean
  get(key: string): string
  set(key: string, value: string): void
  remove(key: string): void
}
declare const UUID: { string(): string }
declare const Script: { setShortcutOutput(data: unknown): void; complete(): void }
declare const args: { shortcutParameter: unknown; queryParameters?: Record<string, string> }
declare const DocumentPicker: { exportData(data: Data, name: string): Promise<string[]> }
declare const Safari: { open(url: string): void }
declare const Device: { batteryLevel(): number }
declare const Pasteboard: { copyString(text: string): void }
declare class Notification {
  title: string
  body: string
  schedule(): Promise<string>
}
declare class CallbackURL {
  constructor(url: string)
  addParameter(key: string, value: string): void
  open(): Promise<Record<string, string>>
}
declare function importModule(path: string): unknown
