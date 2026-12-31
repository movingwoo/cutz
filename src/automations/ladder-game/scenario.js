const id = "ladder-game", name = "Cutz 사다리 타기"
const input = { names: ["민지", "준호", "수아"], results: ["커피 사기", "통과", "통과"] }
const evaluate = WebView.prototype.evaluateJavaScript, present = WebView.prototype.present
const random = Math.random, sheet = Alert.prototype.presentSheet
const history = () => files.get(root + "logs/runs.json")?.toRawString()
const summaries = () => events.filter((line) => line.startsWith("전체 결과 "))
const start = summaries().length, before = history(), menus = []
let draws = 0
try {
  Math.random = () => [0.9, 0][draws++ % 2]
  WebView.prototype.evaluateJavaScript = async () => true
  await direct(id)
  checked(screens.at(-1).includes('id="setup"') && !draws && before === history(), "시작 전 닫기")

  // Manager에서 연 판은 표시 직후 닫는다. 화면을 닫아도 기본 메뉴를 열지 않는다.
  const link = code => code.match(/cutz-action:\/\/local\/[\w-]+\/0/)[0]
  let dismiss, game
  WebView.prototype.present = function () {
    return new Promise(resolve => {
      dismiss = resolve
      checked(!this.shouldAllowRequest({ url: link(screens.at(-1)) }), "입력 신호는 외부 이동 금지")
    })
  }
  WebView.prototype.evaluateJavaScript = async (code, callback) => {
    checked(!callback, "표시 중 콜백 대기 금지")
    if (code.startsWith("take(")) return input
    if (code.startsWith('editor["play"]')) {
      game = code
      dismiss()
    }
    return true
  }
  await manage("단축어", expectedListName(name) + " · 연동", "실행")
  checked(draws === 2 && game.includes('"name":"준호","slot":1,"result":"커피 사기"') &&
    summaries().length === start, "Manager에서 한 번 추첨한 뒤 닫기")

  WebView.prototype.present = present
  WebView.prototype.evaluateJavaScript = async () => false
  Alert.prototype.presentSheet = function () {
    if (this.title === "사다리 타기") menus.push([this.actions.join(), this.message])
    return sheet.call(this)
  }
  await isolated(id, async () => {
    const state = snapshot(id)
    answers.push(["민지,민지", "커피", "통과"], ["2", "커피,차,물", "통과"], ["2", " ", "통과"], null)
    await direct(id)
    checked(prompts.at(-4).join() === "4,당첨,꽝" && prompts.at(-1)[1] === "" && draws === 2, "입력 보존과 취소")
    answers.push(["민지, 준호, 수아", "커피 사기", "통과"])
    await direct(id, "준호", -1)
    checked(draws === 4 && menus[0][0] === "민지,준호,수아,전체 확인" &&
      menus[1][0] === "민지,수아,전체 확인" && menus[1][1] === "준호 · 1번 칸 · 커피 사기" &&
      summaries().length === start, "선택한 이름만 공개하고 종료")
    answers.push(["3", "커피 사기,통과", "통과"])
    await direct(id, "3번", "전체 확인")
    checked(draws === 6 && summaries().length === start + 1 &&
      summaries().at(-1) === "전체 결과 1번 · 2번 칸 · 통과\n2번 · 1번 칸 · 커피 사기\n3번 · 3번 칸 · 통과", "같은 판의 전체 결과")

    const pages = screens.length
    const result = await call(request(id, input))
    checked(result.ok && result.data.assignments[1].slot === 1 && result.data.assignments[1].result === "커피 사기",
      "화면 없는 사전 호출")
    for (const raw of [{}, { ...input, names: ["가", "가", "나"] }, { ...input, results: ["당첨", "통과"] }])
      checked((await call(request(id, raw))).error.code === "INVALID_INPUT", "잘못된 사전 입력")
    checked(draws === 8 && screens.length === pages, "추가 추첨이나 화면 없음")
    checked(snapshot(id) === state && !/준호|커피 사기|assignments/.test(history()), "이름과 결과 미저장")
  })
} finally {
  Math.random = random
  Alert.prototype.presentSheet = sheet
  WebView.prototype.evaluateJavaScript = evaluate
  WebView.prototype.present = present
}
