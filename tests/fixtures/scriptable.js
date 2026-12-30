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
    reads.push(path)
    return files.has(path) || [...files.keys()].some((k) => k.startsWith(path + "/"))
  }
  isFileDownloaded(path) {
    return this.fileExists(path)
  }
  read(path) {
    reads.push(path)
    return files.get(path)
  }
  write(path, data) {
    files.set(path, data)
  }
  createDirectory(path) {
    files.set(path, null)
  }
  listContents(path) {
    reads.push(path)
    return [
      ...new Set(
        [...files.keys()]
          .filter((k) => k.startsWith(path + "/"))
          .map((k) => k.slice(path.length + 1).split("/")[0]),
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
  imports.push(path)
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
    ;(this.values ??= []).push(value)
  }
  textFieldValue(index) {
    return this.values[index]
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
      const index = this.actions.indexOf(key)
      // 공통 설치·배포·독립성 시나리오에서 원하는 항목이 나올 때까지 실제 메뉴를 넘긴다.
      if (index < 0 && (this.title === "단축어" || this.title === "업데이트") &&
          (key.includes(" · ") || key.endsWith(" 업데이트")) && this.actions.includes("더 보기")) {
        menu.unshift(key)
        return this.actions.indexOf("더 보기")
      }
      if (index < 0) throw Error("메뉴에 없는 항목 " + key + " / " + JSON.stringify(this.actions))
      return index
    }
    return key ?? -1
  }
  async presentAlert() {
    events.push(this.title + " " + this.message)
    if (this.values) {
      prompts.push([...this.values])
      const answer = answers.shift()
      if (answer === null) return -1
      if (answer) this.values = answer
    }
    return decisions.shift() ?? 0
  }
}
class WebView {
  async loadHTML(source) {
    screens.push(source)
  }
  async present() {}
  async evaluateJavaScript() {
    return "하나\n둘"
  }
}

const Font = { footnote: () => ({ style: "footnote" }) }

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
    addRow(row) {
      this.rows.push(row)
    }
    removeAllRows() {
      this.rows = []
    }
    reload() {
      this.visible = this.rows.slice()
    }
    async present() {
      this.dismissed = false
      this.reload()
      await present(this)
    }
    async edit(label) {
      const cell = this.find(label)
      if (!cell || cell.dismissOnTap || this.dismissed) throw Error("표에 유지할 버튼 " + label)
      await cell.onTap()
    }
    async visitPages(visit) {
      const seen = new Set()
      while (true) {
        const rows = this.visible.filter(row => row.onSelect)
        const first = rows[0]?.cells[0].title
        checked(!seen.has(first), "같은 페이지 반복 " + first)
        seen.add(first)
        if (visit(rows) || !this.find("더 보기")) return
        await this.edit("더 보기")
      }
    }
    select(title) {
      const row = this.visible.find(item => item.cells[0].title === title)
      if (!row?.onSelect || this.dismissed) throw Error("선택할 수 없는 행 " + title)
      row.onSelect()
      this.dismissed = row.dismissOnSelect
      return row
    }
    find(label, key) {
      return this.visible
        .filter((row) => !key || row.cells[0].title === key)
        .flatMap((row) => row.cells)
        .find((cell) => cell.button && cell.title === label)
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

const Keychain = { contains: () => false }
const decisions = []
const opened = [],
  Safari = { open: (url) => opened.push(url) }
const screens = [],
  answers = [],
  prompts = [],
  reads = [],
  imports = []
const root = "/library/Cutz/"
const remote = "/cloud/CutzPackages/"
const request = (id, input) => ({ schema: 2, op: "run", id, input })
const checked = verifyCondition
const invocations = []
function verifyCondition(value, name) {
  if (!value) throw Error(name + " / " + JSON.stringify({ events, outputs }))
}

async function call(value, ...actions) {
  args.shortcutParameter = value
  menu.push(...actions)
  const before = completed
  const length = outputs.length
  const initial = events.length
  const loaded = imports.length
  const mode = value != null ? "dictionary" : args.queryParameters?.cutz ? "url" : actions.includes("실행") ? "manual" : "manage"
  await runInline()
  for (const path of imports.slice(loaded)) {
    const item = path.match(/\/modules\/([^/]+)\/installs\//)
    if (item) invocations.push({id:item[1],mode})
  }
  verifyCondition(menu.length === 0, "선택되지 않은 메뉴 " + JSON.stringify(menu))
  verifyCondition(completed === before + 1, "완료 횟수")
  if (value == null) {
    verifyCondition(outputs.length === length, "관리 메뉴 출력")
    return
  }
  verifyCondition(events.length === initial, "실행 중 UI 또는 통신")
  verifyCondition(outputs.length === length + 1, "결과 개수")
  return outputs[length]
}

function seed(packages) {
  for (const [path, b64] of Object.entries(packages)) files.set(remote + path, Data.fromBase64String(b64))
}
async function manage(...actions) {
  args.queryParameters = {}
  return call(undefined, ...actions)
}
async function direct(id, ...actions) {
  args.queryParameters = { cutz: id }
  return call(undefined, ...actions)
}
const installedFiles = (id) =>
  [...files].filter(([name]) => name.startsWith(root + "modules/" + id + "/") && files.get(name))
function snapshot(id) {
  const dir = root + (id === "manager" ? "manager/" : "modules/" + id + "/")
  return JSON.stringify(
    [...files]
      .filter(([path, data]) => path.startsWith(dir) && data)
      .map(([path, data]) => [path, data.getBytes()]),
  )
}
function expectedListName(name) {
  checked(name.startsWith("Cutz "), "원본 이름 접두어 유지")
  return name.slice("Cutz ".length)
}
async function setup(items) {
  await manage("단축어", "목록 새로고침")
  for (const item of items) {
    const { id, name } = item
    checked((await call(request(id, {}))).error?.code === "NOT_INSTALLED", "승인 전 차단")
    await manage("단축어", expectedListName(name) + " · 미설치", "단축어 없이 연동")
    const state = files.get(root + "modules/" + id + "/state.json")
    checked(state && JSON.parse(state.toRawString()).current.version === item.version, "설치 버전 확인 " + id)
  }
}
async function isolated(id, fn) {
  const kept = [...files].filter(
    ([path]) =>
      path.startsWith(root + "manager/") ||
      path.startsWith(root + "catalog/") ||
      path.startsWith(root + "seen/") ||
      path.startsWith(remote),
  )
  for (const [path] of kept) files.delete(path)
  files.set(root + "manager/state.lock", Data.fromString("busy"))
  files.set(root + "manager/state.json", Data.fromString("broken"))
  const startRead = reads.length, startImport = imports.length
  try {
    await fn()
    for (const path of [...reads.slice(startRead), ...imports.slice(startImport)]) {
      checked(
        path === root + "modules/" + id ||
          path === root + "logs" ||
          path.startsWith(root + "modules/" + id + "/") ||
          path.startsWith(root + "logs/"),
        "금지 경로 " + path,
      )
    }
  } finally {
    files.delete(root + "manager/state.lock")
    for (const [path, value] of kept) files.set(path, value)
  }
}
