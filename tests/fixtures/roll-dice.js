// Scriptable 모의 환경에서 설치, 사전 호출, 선택 취소, 결과 전송 실패를 검사한다.
async function diceScenario(url) {
  const check = verifyCondition
  const id = "roll-dice", name = "Cutz 주사위 굴리기"
  const request = { schema: 1, op: "run", id, input: { d20: 1, d6: 2 } }
  const links = [], saved = [], copied = []
  globalThis.Safari = { open: link => links.push(link) }
  globalThis.Pasteboard = { copyString: value => copied.push(value) }
  globalThis.DocumentPicker = { exportData: async (_, file) => { saved.push(file); return [file] } }
  await call(undefined, "둘러보기", name, "받기")
  check((await call(request)).error.code === "NOT_INSTALLED", "설치 승인 전")
  await call(undefined, "내 단축어", name, "추가 확인")
  check(url && links.join() === url && !saved.length && !copied.length, "주사위 전용 링크 한 번")
  let draws = 0, opened = 0, shown = 0, mode = "cancel", webInputs = 0
  const updates = []
  let limitsChecked = false
  Math.random = () => {
    const n = draws++
    if (n >= 3 && n < 6) return 0
    if (n >= 6 && n < 9) return .999
    return [2 / 6, 4 / 6, .999][n % 3]
  }
  const equation = "3 + 5 + 20 = 28"
  installTable(table => {
    check(![...files.keys()].some(key => key.endsWith("/state.lock")), "입력 대기 중 잠금")
    if (mode === "load") throw Error("UITable")
    opened++
    const count = key => table.visible.find(row => row.cells[0].title === key).cells[2].title
    check(count("d6") === "2" && count("d20") === "0", "기본 수량")
    if (mode === "cancel") {
      table.tap("비우기")
      check(!table.find("굴리기") && !table.find("−", "d6"), "0개 제한")
      table.tap("다른 종류")
      for (let faces = 2; faces <= 20; faces++) check(count("d" + faces) === "0", "면수 " + faces)
      const plus = table.tap("+", "d19")
      for (let n = 0; n < 20; n++) plus.onTap()
      check(!table.find("+") && count("d19") === "20", "20개 상한")
      table.tap("−", "d19")
      check(count("d19") === "19" && table.find("+", "d20"), "감소 후 다른 종류 선택")
      limitsChecked = true
      return
    }
    table.tap("+", "d20")
    check(count("d20") === "1" && table.visible[1].cells[0].title === "d6 × 2 + d20 × 1", "혼합 수량")
    const submit = table.tap("굴리기")
    check(table.dismissed, "굴리기만 표 닫기")
    submit.onTap()
  })
  function clickOrClose(view) {
    check(![...files.keys()].some(key => key.endsWith("/state.lock")), "다시 굴리기 대기 중 잠금")
    if (!view.shouldAllowRequest || mode !== "repeat" || updates.length === 2) return view.close()
    const url = "cutz-result://repeat/" + (updates.length + 1)
    check(view.shouldAllowRequest({ url: "about:blank" }), "결과 문서 허용")
    check(!view.shouldAllowRequest({ url }) && !view.shouldAllowRequest({ url }), "연속 탭 차단")
  }
  WebView.prototype.loadHTML = async function(source) {
    if (source.includes("showQuantities(")) {
      webInputs++
      throw Error("비어 있는 선택 화면")
    }
    if (this.close) {
      updates.push(source)
      clickOrClose(this)
      return
    }
    check(source.includes(equation) && source.includes("d20 · 20") && source.includes("다시 굴리기"), "표시할 결과")
    if (mode === "result") throw Error("결과 전송 실패")
  }
  WebView.prototype.present = function() {
    shown++
    const end = new Promise(resolve => { this.close = resolve })
    clickOrClose(this)
    return end
  }
  WebView.prototype.evaluateJavaScript = async function() {
    webInputs++
    return new Promise(() => {})
  }
  args.queryParameters = { cutz: id }
  await call(undefined)
  check(limitsChecked && opened === 1 && !draws && !shown, "수량 제한 확인 후 취소 시 미실행")
  mode = "repeat"
  await call(undefined)
  check(!webInputs, "첫 표시와 반복 중 WebView의 자바스크립트 응답을 기다리지 않음")
  check(draws === 9 && opened === 2 && shown === 1 && updates.length === 2, "선택과 창은 한 번, 굴리기는 세 번")
  check(updates[0].includes("1 + 1 + 1 = 3") && updates[1].includes("6 + 6 + 20 = 32"), "같은 구성으로 새 결과 표시")
  mode = "ok"
  args.queryParameters = {}
  await call(undefined, "내 단축어", name, "실행")
  check(opened === 3 && shown === 2 && draws === 12 && !events.includes(name + " " + equation), "화면 한 번씩")
  args.queryParameters = { cutz: id }
  mode = "result"
  await call(undefined)
  check(draws === 15 && events.filter(e => e === name + " " + equation).length === 1, "같은 결과만 기본 창에 표시")
  mode = "load"
  await call(undefined, -1)
  check(draws === 15, "기본 메뉴 취소")
  globalThis.UITable = undefined
  const alert = Alert.prototype.presentAlert
  let repeats = 0
  Alert.prototype.presentAlert = function() {
    if (this.input !== undefined) this.input = "1"
    if (this.actions.includes("다시 굴리기") && !repeats++) return this.actions.indexOf("다시 굴리기")
    return alert.call(this)
  }
  await call(undefined, "d20", "굴리기")
  check(draws === 21 && repeats === 2 && events.at(-1) === name + " " + equation, "기본 메뉴로 혼합 선택 후 한 번 더 굴리기")
  const result = await call(request)
  check(result.ok && JSON.stringify(result.data) === JSON.stringify({
    sides: [6, 6, 20], rolls: [3, 5, 20], total: 28, text: equation,
  }), "사전 입력 우선과 화면 없는 반환")
  for (const input of [{ count: 1.5 }, { d6: 1, d20: 20 }, { d7: -1 }, {}])
    check((await call({ ...request, input })).error.code === "INVALID_INPUT", "잘못된 입력 거부")
  check(draws === 24 && opened === 4 && shown === 2 && !webInputs, "실행 수와 입력 화면")
  return "OK"
}
