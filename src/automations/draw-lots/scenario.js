const id = "draw-lots",
  name = "Cutz 제비 뽑기"
const originalRandom = Math.random,
  load = WebView.prototype.loadHTML,
  sheet = Alert.prototype.presentSheet
let draws = 0
Math.random = () => [0.9, 0.1][draws++ % 2]
const summaries = () => events.filter((e) => e.startsWith("전체 결과 "))
const historyText = () => files.get(root + "logs/runs.json")?.toRawString()
const before = historyText(),
  start = summaries().length
answers.push(["3", "3"], ["1e1", "1"], ["5", "2.5"], null)
await direct(id)
checked(prompts.at(-4).join() === "3,1" && draws === 0 && before === historyText(), "초깃값과 입력 취소")

const first = screens.length
const numbers = []
Alert.prototype.presentSheet = function () {
  if (this.title === "제비를 고르세요") numbers.push(this.actions.join())
  return sheet.call(this)
}
await direct(id, "2번", "전체 보기", "계속 뽑기", "1번", "3번")
Alert.prototype.presentSheet = sheet
checked(
  numbers.join("/") === "1번,2번,3번,전체 보기/1번,3번,전체 보기/1번,3번,전체 보기/3번,전체 보기",
  "선택 가능 번호 유지",
)
checked(draws === 2 && screens.length === first + 3, "세 장 한 번만 섞기")
checked(
  screens[first].includes("2번 제비") && screens[first].includes("당첨") && !screens[first].includes("꽝"),
  "한 장만 전달",
)
checked(screens[first + 1].includes("1번 제비") && !screens[first + 1].includes("당첨"), "앞사람 결과 숨기기")
checked(
  summaries().length === start + 1 && summaries().at(-1) === "전체 결과 1번 꽝\n2번 당첨\n3번 꽝",
  "마지막 한 번 공개",
)

answers.push(["5", "2"])
await manage("내 단축어", name, "실행", "전체 보기", "모두 공개")
const full = summaries().at(-1)
checked(
  draws === 6 &&
    summaries().length === start + 2 &&
    full.split("당첨").length === 3 &&
    full.split("꽝").length === 4,
  "수동 실행과 중간 공개",
)

await isolated(id, async () => {
  const state = snapshot(id)
  await direct(id, "2번", -1)
  checked(draws === 8 && summaries().length === start + 2, "판 취소")
  WebView.prototype.loadHTML = async () => {
    throw Error("offline")
  }
  let fallback
  Alert.prototype.presentSheet = function () {
    if (this.title === "2번 제비") fallback = this.message
    return sheet.call(this)
  }
  await direct(id, "2번", "다음 사람", -1)
  Alert.prototype.presentSheet = sheet
  WebView.prototype.loadHTML = load
  checked(
    draws === 10 && fallback === "당첨" && summaries().length === start + 2,
    "기본 메뉴에서도 같은 한 장만 공개",
  )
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
Math.random = originalRandom
