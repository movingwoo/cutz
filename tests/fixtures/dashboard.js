// 실제 JavaScriptCore에서 호스트가 보내는 메시지와 Scriptable 호출을 확인한다.
// 화면의 클릭과 레이아웃은 tests/webkit.cjs에서 따로 검사한다.
async function dashboardScenario(fixture) {
  const saved = []
  const actions = ["get", "confirm", "edit", "sync", "inspect"]
  const responses = []
  const opened = []
  const name = "Cutz Manager"
  const id = "cutz-manager"
  let synced = false
  globalThis.Safari = {
    open(url) {
      opened.push(url)
    },
  }
  globalThis.DocumentPicker = {
    async exportData(data, file) {
      verifyCondition(
        data.toRawString !== undefined && String.fromCharCode(...data.getBytes().slice(0, 4)) === "AEA1",
        "서명 파일"
      )
      saved.push(file)
      return [file]
    },
  }
  globalThis.CallbackURL = class {
    constructor(url) {
      verifyCondition(url === "shortcuts://x-callback-url/run-shortcut", "이름 확인 URL")
    }
    addParameter(key, value) {
      if (key === "name") verifyCondition(value === "Cutz 목록 확인", "도구 이름")
      else if (key === "input") verifyCondition(value === "text", "입력 유형")
      else
        verifyCondition(key === "text" && value.includes("입력 시험") === fixture && value.includes(name), "동적 이름 대조")
    }
    async open() {
      return { result: ("Cutz 목록 확인\r\n" + name).normalize("NFD") }
    }
  }
  let close
  WebView.prototype.loadHTML = async function (source) {
    verifyCondition(source.includes("window.Cutz"), "관리 화면 포함")
  }
  WebView.prototype.present = function (fullscreen) {
    verifyCondition(fullscreen === false && this.payload?.type === "model", "표시 전에 첫 화면 준비")
    return new Promise((resolve) => {
      close = resolve
    })
  }
  WebView.prototype.evaluateJavaScript = async function (source, callback) {
    return evaluateDashboard(this, source, callback, (payload) => {
      if (payload.type === "model") {
        const item = payload.model.items.find((i) => i.id === id)
        const action = actions.shift()
        if (action === "confirm") verifyCondition(item.pending && !item.current, "추가 확인 대기")
        if (action === "edit") verifyCondition(!item.pending && item.current === "0.0.1", "추가 기록")
        if (action === "inspect") synced = item.found === true
        if (action) return { action, id }
        close()
        return null
      }
      responses.push(payload.title)
      return true
    })
  }
  await call(undefined, "설정", "설치 상태 점검")
  verifyCondition(!close && events.some((e) => e.startsWith("설치 상태 점검")), "기본 메뉴에서 먼저 시작")
  args.queryParameters = { menu: "web" }
  await call(undefined)
  args.queryParameters = {}
  verifyCondition(!saved.length && /^https:\/\/www\.icloud\.com\/shortcuts\/[0-9a-f]{32}$/.test(opened.shift()), "Manager iCloud 링크")
  verifyCondition(opened[0] === "shortcuts://open-shortcut?name=" + encodeURIComponent(name), "편집")
  verifyCondition(
    synced && responses.includes("설치 상태 점검") && !responses.includes("작업을 완료하지 못했습니다"),
    "기기 이름 대조와 점검"
  )
  return "OK"
}
