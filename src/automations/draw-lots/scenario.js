const id = "draw-lots",
  name = "Cutz 제비 뽑기"
const originalRandom = Math.random,
  load = WebView.prototype.loadHTML,
  evaluate = WebView.prototype.evaluateJavaScript,
  sheet = Alert.prototype.presentSheet
let draws = 0
const summaries = () => events.filter((e) => e.startsWith("전체 결과 "))
const historyText = () => files.get(root + "logs/runs.json")?.toRawString()
const before = historyText(),
  start = summaries().length
const menus = []
try {
  Math.random = () => [0.9, 0.1][draws++ % 2]
  WebView.prototype.evaluateJavaScript = async () => true
  Alert.prototype.presentSheet = function () {
    if (this.title === "제비 뽑기") menus.push([this.actions.join(), this.message])
    return sheet.call(this)
  }
  answers.push(["3", "3"], ["1e1", "1"], ["5", "2.5"], null)
  await direct(id)
  checked(prompts.at(-4).join() === "3,1" && draws === 0 && before === historyText(), "초깃값과 입력 취소")

  const first = screens.length
  await direct(id)
  checked(draws === 2 && screens.length === first + 1 && menus.length === 0, "입력 후 카드판 한 번")
  checked(screens[first].includes('id="cards"') && screens[first].includes("전체 확인"), "카드와 전체 확인")
  checked(summaries().length === start, "카드판 닫을 때 자동 공개 금지")
  answers.push(["5", "2"])
  await manage("단축어", expectedListName(name) + " · 연동", "실행")
  checked(draws === 6 && screens.length === first + 2 && menus.length === 0, "Manager에서 같은 화면 사용")

  await isolated(id, async () => {
    const state = snapshot(id)
    WebView.prototype.loadHTML = async () => {
      throw Error("offline")
    }
    await direct(id, "2번", -1)
    checked(
      draws === 8 && menus[0][0] === "1번,2번,3번,전체 확인" &&
        menus[1][0] === "1번,3번,전체 확인" && menus[1][1] === "2번 당첨" && summaries().length === start,
      "기본 메뉴에서 고른 번호만 공개하고 취소",
    )
    await direct(id, "2번", "전체 확인")
    checked(
      draws === 10 && summaries().length === start + 1 &&
        summaries().at(-1) === "전체 결과 1번 꽝\n2번 당첨\n3번 꽝",
      "화면 실패 시 같은 판의 전체 결과 한 번 공개",
    )
    WebView.prototype.loadHTML = load
    const pages = screens.length
    const result = await call(request(id, { count: 3, winners: 1 }))
    checked(
      result.ok && result.data.text === "1번 꽝, 2번 당첨, 3번 꽝" && result.data.tickets[1].result === "당첨",
      "화면 없는 사전 응답",
    )
    for (const input of [{}, { count: 3, winners: "1" }, { count: 3, winners: 3 }, { count: 5, winners: 0.5 }]) {
      checked((await call(request(id, input))).error?.code === "INVALID_INPUT", "잘못된 입력")
    }
    checked(draws === 12 && screens.length === pages, "추가 난수와 화면 금지")
    checked(snapshot(id) === state && !/당첨|꽝|tickets|winners/.test(historyText()), "판 저장 금지")
  })
} finally {
  Math.random = originalRandom
  Alert.prototype.presentSheet = sheet
  WebView.prototype.loadHTML = load
  WebView.prototype.evaluateJavaScript = evaluate
}
