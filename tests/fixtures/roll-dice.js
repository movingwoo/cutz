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
  let draws = 0, opened = 0, shown = 0, mode = "cancel"
  Math.random = () => [2 / 6, 4 / 6, .999][draws++ % 3]
  const equation = "3 + 5 + 20 = 28"
  WebView.prototype.loadHTML = async function() {
    if (mode === "load") throw Error("WebView")
  }
  WebView.prototype.present = function() {
    check(![...files.keys()].some(key => key.endsWith("/state.lock")), "입력 대기 중 잠금")
    opened++
    return new Promise(resolve => { this.close = resolve })
  }
  WebView.prototype.evaluateJavaScript = async function(source, callback) {
    if (source.startsWith("window.Cutz.finish(")) return this.close()
    const value = evaluateDashboard(this, source, callback, q => {
      check(q.type === "quantities" && q.picker.initial === "d6" && q.field.default === 2, "기본 수량")
      if (mode === "cancel") {
        this.close()
        return null
      }
      return request.input
    })
    if (this.payload?.type === "show") {
      check(this.payload.message === equation && this.payload.image.svg.includes("d20 · 20"), "표시할 결과")
      if (mode === "result") throw Error("결과 전송 실패")
      shown++
      this.close()
    }
    return value
  }
  args.queryParameters = { cutz: id }
  await call(undefined)
  check(opened === 1 && !draws && !shown, "취소 시 미실행")
  mode = "ok"
  await call(undefined)
  args.queryParameters = {}
  await call(undefined, "내 단축어", name, "Manager에서 실행")
  check(opened === 3 && shown === 2 && draws === 6 && !events.includes(name + " " + equation), "화면 한 번씩")
  args.queryParameters = { cutz: id }
  mode = "result"
  await call(undefined)
  check(draws === 9 && events.filter(e => e === name + " " + equation).length === 1, "같은 결과만 기본 창에 표시")
  mode = "load"
  await call(undefined, -1)
  check(draws === 9, "기본 메뉴 취소")
  const alert = Alert.prototype.presentAlert
  Alert.prototype.presentAlert = function() {
    if (this.input !== undefined) this.input = "1"
    return alert.call(this)
  }
  await call(undefined, "d20", "굴리기")
  check(draws === 12 && events.at(-1) === name + " " + equation, "기본 메뉴로 혼합 선택")
  const result = await call(request)
  check(result.ok && JSON.stringify(result.data) === JSON.stringify({
    sides: [6, 6, 20], rolls: [3, 5, 20], total: 28, text: equation,
  }), "사전 입력 우선과 화면 없는 반환")
  for (const input of [{ count: 1.5 }, { d6: 1, d20: 20 }, { d7: -1 }, {}])
    check((await call({ ...request, input })).error.code === "INVALID_INPUT", "잘못된 입력 거부")
  check(draws === 15 && opened === 4 && shown === 2, "실행 수")
  return "OK"
}
