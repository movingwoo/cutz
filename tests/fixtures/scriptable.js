// 빌드한 인라인 코드와 CJS 파일을 한 JavaScriptCore 환경에서 실행한다.
// Scriptable의 화면, 디스크, 네트워크만 메모리로 대체한다.
const files = new Map()
const events = []
const menu = []
const outputs = []
let serial = 0
let completed = 0
const args = {}
const Script = {
  setShortcutOutput(value) {
    outputs.push(value)
  },
  complete() {
    completed++
  },
}
const UUID = {
  string() {
    return "11111111-1212-4747-8888-" + String(++serial).padStart(12, "0")
  },
}
class Data {
  constructor(bytes) {
    this.bytes = Array.from(bytes)
  }
  static fromBytes(bytes) {
    return new Data(bytes)
  }
  static fromBase64String(value) {
    return new Data(decodeBase64(value))
  }
  static fromString(text) {
    return new Data(Array.from(unescape(encodeURIComponent(text)), (c) => c.charCodeAt(0)))
  }
  getBytes() {
    return this.bytes.slice()
  }
  toRawString() {
    let text = ""
    for (let i = 0; i < this.bytes.length; i += 4096) text += String.fromCharCode(...this.bytes.slice(i, i + 4096))
    return decodeURIComponent(escape(text))
  }
}
class FileManager {
  static local() {
    return new FileManager()
  }
  static iCloud() {
    return new FileManager()
  }
  libraryDirectory() {
    return "/library"
  }
  documentsDirectory() {
    return "/cloud"
  }
  joinPath(a, b) {
    return a + "/" + b
  }
  fileExists(path) {
    return files.has(path)
  }
  isFileDownloaded(path) {
    return this.fileExists(path)
  }
  read(path) {
    return files.get(path)
  }
  write(path, data) {
    files.set(path, data)
  }
  createDirectory(path) {
    files.set(path, null)
  }
  listContents(path) {
    return [
      ...new Set(
        [...files.keys()]
          .filter((k) => k.startsWith(path + "/"))
          .map((k) => k.slice(path.length + 1).split("/")[0])
      ),
    ]
  }
  remove(path) {
    for (const k of files.keys()) if (k === path || k.startsWith(path + "/")) files.delete(k)
  }
  move(a, b) {
    // 기존 파일이 있는 경로로 이동하면 오류가 나는 기기 동작을 재현한다.
    this.copy(a, b)
    files.delete(a)
  }
  copyBytes(a, b) {
    if (!files.has(a)) throw Error("missing file " + a)
    files.set(b, files.get(a))
  }
  copy(a, b) {
    if (this.fileExists(b)) throw Error("exists")
    this.copyBytes(a, b)
  }
  async downloadFileFromiCloud(path) {
    events.push("download " + path)
  }
}
function importModule(path) {
  const module = { filename: path, exports: {} }
  Function("module", files.get(path).toRawString())(module)
  return module.exports
}
class Request {
  constructor(url) {
    this.url = url
  }
  async load() {
    events.push(this.url)
    this.response = { statusCode: 200 }
    return files.get(this.url)
  }
}
class Alert {
  constructor() {
    this.actions = []
  }
  addTextField(_, value) {
    this.input = value
  }
  textFieldValue() {
    return this.input
  }
  addAction(label) {
    this.actions.push(label)
  }
  addDestructiveAction(label) {
    this.actions.push(label)
  }
  addCancelAction() {}
  async presentSheet() {
    events.push(this.title)
    const key = menu.shift()
    if (typeof key === "string") {
      const index = this.actions.findIndex((label) => label.startsWith(key))
      if (index < 0) throw Error("메뉴에 없는 항목 " + key)
      return index
    }
    return key ?? -1
  }
  async presentAlert() {
    events.push(this.title + " " + this.message)
    return 0
  }
}
class WebView {
  async loadHTML() {}
  async present() {}
  async evaluateJavaScript() {
    return "하나\n둘"
  }
}

// Scriptable 표에서 실제로 표시한 행과 버튼을 눌러 입력부터 닫기까지 확인한다.
function installTable(present) {
  globalThis.UITableRow = class {
    cells = []
    addText(title, subtitle) {
      const cell = { title, subtitle, centerAligned() {} }
      this.cells.push(cell)
      return cell
    }
    addButton(title) {
      const cell = this.addText(title)
      cell.button = true
      return cell
    }
  }
  globalThis.UITable = class {
    rows = []
    addRow(row) { this.rows.push(row) }
    removeAllRows() { this.rows = [] }
    reload() { this.visible = this.rows.slice() }
    async present() {
      this.reload()
      await present(this)
    }
    find(label, key) {
      return this.visible.filter(row => !key || row.cells[0].title === key)
        .flatMap(row => row.cells).find(cell => cell.button && cell.title === label)
    }
    tap(label, key) {
      const cell = this.find(label, key)
      if (!cell || this.dismissed) throw Error("선택할 수 없는 버튼 " + key + " " + label)
      cell.onTap()
      this.dismissed = cell.dismissOnTap
      return cell
    }
  }
}

// Scriptable에 전달한 표현식을 그대로 실행하고 화면과 사용자의 응답만 대체한다.
function evaluateDashboard(view, source, callback, respond) {
  const document = {
    querySelector: () => ({ getBoundingClientRect: () => ({ height: view.zeroHeight ? 0 : 44 }) }),
    querySelectorAll: () => [1, 2, 3, 4],
  }
  if (!view.window) {
    view.window = {
      Cutz: {
        receive(payload, done) {
          view.payload = payload
          view.done = done
        },
        finish() {},
      },
    }
  }
  const evaluate = Function("window", "document", "completion", "requestAnimationFrame", "return " + source)
  if (!callback) return evaluate(view.window, document)
  return new Promise((resolve) => {
    evaluate(view.window, document, resolve, (draw) => draw())
    if (view.window.cutzReply?.notify) {
      const answer = respond(view.payload)
      if (answer != null) view.done(answer)
    }
  })
}
const Keychain = { contains: () => false }
const textRequest = { schema: 1, op: "run", id: "test-text", input: { text: "하나\n둘" } }
function verifyCondition(value, name) {
  if (!value) throw Error(name + " / " + JSON.stringify({ events, outputs }))
}

async function call(value, ...actions) {
  args.shortcutParameter = value
  menu.push(...actions)
  const before = completed
  const length = outputs.length
  const initial = events.length
  await runInline()
  verifyCondition(menu.length === 0, "선택되지 않은 메뉴")
  verifyCondition(completed === before + 1, "완료 횟수")
  if (value == null) {
    verifyCondition(outputs.length === length, "관리 메뉴 출력")
    return
  }
  verifyCondition(events.length === initial, "실행 중 UI 또는 통신")
  verifyCondition(outputs.length === length + 1, "결과 개수")
  return outputs[length]
}

async function scenario(devCloud = false) {
  verifyCondition((await call(textRequest)).error.code === "SETUP_REQUIRED", "초기 상태")
  verifyCondition((await call("")).error.code === "INVALID_INPUT", "빈 문자열")
  await call(undefined, ...(devCloud ? [0] : []), "자동화 찾기", "입력 시험", "내 자동화", "입력 시험", "실행")
  verifyCondition(events.includes("입력 시험 하나\n둘"), "직접 실행")
  let output = await call(textRequest)
  verifyCondition(output.ok && output.data.text === "하나\n둘", "오프라인 실행")
  await call(undefined, "자동화 찾기", "설정 시험")
  output = await call({ schema: 1, op: "run", id: "test-value", input: { batteryPercent: 80 } })
  verifyCondition(output.ok && output.data.notify === true, "설정 시험")
  const file = [...files.keys()].find((k) => k.endsWith("/manager.js"))
  files.set(file, Data.fromString("changed"))
  verifyCondition((await call(textRequest)).error.code === "VERIFY_FAILED", "손상 파일 거부")
  await call(null, 0)
  verifyCondition((await call(textRequest)).ok, "동일 버전 복구")
  await call(null, "내 자동화", "입력 시험", "삭제", "설정 삭제", "비밀 값 삭제")
  verifyCondition((await call(textRequest)).error.code === "NOT_INSTALLED", "삭제")
  return "OK"
}
