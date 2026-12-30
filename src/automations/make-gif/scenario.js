const id = "make-gif", name = "Cutz GIF 만들기"
const input = { count: 3, mode: "pingpong", seconds: 0.5 }
const evaluate = WebView.prototype.evaluateJavaScript, present = WebView.prototype.present
const history = () => files.get(root + "logs/runs.json")?.toRawString()
let messages = [], url, dismiss, visible = false, shares = 0, encodes = 0
try {
  const before = history()
  WebView.prototype.evaluateJavaScript = async () => false
  await manage("단축어", expectedListName(name) + " · 연동", "실행")
  checked(events.at(-1).includes("기존 GIF 만들기 단축어") && history() === before, "화면 실패 시 기본 안내")
  const link = source => source.match(/cutz-action:\/\/local\/[\w-]+\/0/)[0]
  function signal(view) {
    if (!messages.length) dismiss()
    else checked(!view.shouldAllowRequest({ url }), "화면 신호로 외부 탐색 불가")
  }
  WebView.prototype.present = function () {
    visible = true
    url = link(screens.at(-1))
    return new Promise(resolve => {
      dismiss = () => { visible = false; resolve() }
      signal(this)
    })
  }
  WebView.prototype.evaluateJavaScript = async function (code, callback) {
    checked(!callback, "화면 콜백 대기 금지")
    if (code.startsWith("take(")) {
      checked(visible && url !== link(code), "일회용 응답 링크")
      url = link(code)
      const message = messages.shift()
      if (message === "cancelled" || message === "shared") Promise.resolve().then(dismiss)
      return message
    }
    checked(!code.includes('editor["pick"]'), "사진 선택창 자동 열기 금지")
    if (code.includes('editor["encode"]')) {
      checked(code.includes('"order":[1,2,3,2]') && code.includes('"seconds":0.5'), "저장 순서와 간격")
      encodes++
      signal(this)
    }
    if (code.includes('editor["share"]')) {
      checked(visible && encodes > shares, "편집기에서 GIF 공유")
      shares++
      signal(this)
    }
    return true
  }
  await direct(id)
  checked(screens.at(-1).includes('multiple accept="image/*"') && history() === before, "선택 전에 닫기")
  messages = [input]
  await direct(id)
  checked(encodes === 1 && !shares, "압축 중 닫기")
  messages = [input, "encoded", "cancelled"]
  await manage("단축어", expectedListName(name) + " · 연동", "실행")
  checked(encodes === 2 && shares === 1, "이미지 저장 취소 후 재실행 금지")
  messages = [input, "encoded", "shared"]
  await direct(id)
  checked(encodes === 3 && shares === 2, "URL 실행에서 GIF 생성과 공유 한 번씩")
  await isolated(id, async () => {
    const state = snapshot(id)
    const result = await call(request(id, input))
    checked(result.ok && result.data.order.join() === "1,2,3,2" && result.data.seconds === 0.5, "사전 호출")
    checked((await call(request(id, { ...input, photo: "원본" }))).error.code === "INVALID_INPUT", "사진 입력 거절")
    checked(snapshot(id) === state && !/R0lGODlh|pingpong|원본/.test(history()), "사진과 재생 설정 미기록")
  })
} finally {
  WebView.prototype.evaluateJavaScript = evaluate
  WebView.prototype.present = present
}
