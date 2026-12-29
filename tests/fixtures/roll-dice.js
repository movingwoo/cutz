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
  let limitsChecked = false
  Math.random = () => [2 / 6, 4 / 6, .999][draws++ % 3]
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
  WebView.prototype.loadHTML = async function(source) {
    if (source.includes("showQuantities(")) {
      webInputs++
      throw Error("비어 있는 선택 화면")
    }
    check(source.includes(equation) && source.includes("d20 · 20"), "표시할 결과")
    if (mode === "result") throw Error("결과 전송 실패")
  }
  WebView.prototype.present = async function() { shown++ }
  WebView.prototype.evaluateJavaScript = async function() {
    webInputs++
    throw Error("단독 입력은 WebView의 응답에 의존하지 않음")
  }
  args.queryParameters = { cutz: id }
  await call(undefined)
  check(limitsChecked && opened === 1 && !draws && !shown, "수량 제한 확인 후 취소 시 미실행")
  mode = "ok"
  await call(undefined)
  args.queryParameters = {}
  await call(undefined, "내 단축어", name, "실행")
  check(opened === 3 && shown === 2 && draws === 6 && !events.includes(name + " " + equation), "화면 한 번씩")
  args.queryParameters = { cutz: id }
  mode = "result"
  await call(undefined)
  check(draws === 9 && events.filter(e => e === name + " " + equation).length === 1, "같은 결과만 기본 창에 표시")
  mode = "load"
  await call(undefined, -1)
  check(draws === 9, "기본 메뉴 취소")
  globalThis.UITable = undefined
  const alert = Alert.prototype.presentAlert
  Alert.prototype.presentAlert = function() {
    if (this.input !== undefined) this.input = "1"
    return alert.call(this)
  }
  await call(undefined, "d20", "굴리기")
  check(draws === 12 && events.at(-1) === name + " " + equation, "표가 없는 환경에서 기본 메뉴로 혼합 선택")
  const result = await call(request)
  check(result.ok && JSON.stringify(result.data) === JSON.stringify({
    sides: [6, 6, 20], rolls: [3, 5, 20], total: 28, text: equation,
  }), "사전 입력 우선과 화면 없는 반환")
  for (const input of [{ count: 1.5 }, { d6: 1, d20: 20 }, { d7: -1 }, {}])
    check((await call({ ...request, input })).error.code === "INVALID_INPUT", "잘못된 입력 거부")
  check(draws === 15 && opened === 4 && shown === 2 && !webInputs, "실행 수와 입력 화면")
  return "OK"
}
