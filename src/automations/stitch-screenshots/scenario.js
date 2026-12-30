const id = "stitch-screenshots", name = "Cutz 스크린샷 자동 병합"
const input = { rows: [[9, 1, 2, 3, 4, 0], [9, 2, 3, 4, 5, 0], [9, 2, 3, 4, 5, 0]] }
const evaluate = WebView.prototype.evaluateJavaScript
const present = WebView.prototype.present
const history = () => files.get(root + "logs/runs.json")?.toRawString()
let picks = 0, saves = 0, photoWrites = 0
try {
  const before = history()
  globalThis.DocumentPicker = {
    async exportData() {
      saves++
      return []
    },
  }
  globalThis.Image = { fromData: data => ({ bytes: data.getBytes() }) }
  globalThis.Photos = {
    async fromLibrary() { return ++picks },
    save(image) {
      checked(visible && image.bytes.join() === "137,80,78,71,13,10,26,10", "미리보기에서 사진 저장 요청")
      photoWrites++
    },
  }
  Data.fromPNG = photo => ({ toBase64String: () => "photo" + photo })
  const start = screens.length
  WebView.prototype.evaluateJavaScript = async () => false
  await manage("단축어", expectedListName(name) + " · 연동", "실행")
  checked(events.at(-1).includes("저장하지 않았습니다") && saves === 0 && history() === before, "화면 실패 안내")
  let messages = [null], previews = 0, dismiss, added = 0, url, visible = false
  const link = source => source.match(/cutz-action:\/\/local\/[\w-]+\/0/)[0]
  function submit(view) {
    if (messages[0] === null) {
      messages.shift()
      dismiss()
    } else {
      checked(!view.shouldAllowRequest({ url }), "로컬 응답 외부 탐색 차단")
    }
  }
  WebView.prototype.present = function () {
    visible = true
    url = link(screens.at(-1))
    return new Promise(resolve => {
      dismiss = () => { visible = false; resolve() }
      submit(this)
    })
  }
  WebView.prototype.evaluateJavaScript = async function (code, callback) {
    checked(!visible || !callback, "표시 중인 화면의 콜백 대기 금지")
    if (code.includes('editor["add"]')) {
      checked(code.includes('"photo' + (++added) + '"'), "사진 순서")
      return true
    }
    if (code.startsWith("take(")) {
      checked(visible && url !== link(code), "제출마다 새 응답 링크")
      url = link(code)
      const value = messages.shift()
      if (typeof value === "string") Promise.resolve().then(dismiss)
      return value
    }
    if (code.includes('editor["preview"]')) {
      checked(code.includes('"overlaps":[3,0]') && code.includes('"review":[2]'), "경계 전달")
      previews++
      submit(this)
    }
    if (code.includes('editor["photoResult"]')) dismiss()
    return true
  }
  await direct(id)
  checked(screens.at(-1).includes('multiple accept="image/*"') && history() === before, "여러 장 선택 전 취소")
  messages = [input, null]
  await direct(id)
  checked(previews === 1 && saves === 0 && screens.length === start + 3, "미리보기 닫기")
  messages = [input, "iVBORw0KGgo="]
  await manage("단축어", expectedListName(name) + " · 연동", "실행")
  checked(previews === 2 && saves === 1 && picks === 0, "저장 취소 후 재시도 금지")
  messages = ["pick-photos", input, null]
  await direct(id, "사진 추가", "선택 완료")
  checked(previews === 3 && picks === 3 && added === 3 && saves === 1, "사진 보관함에서 한 장씩 추가")
  checked(!screens.at(-1).includes("photo1"), "원본과 화면 소스 분리")
  messages = [input, { photo: "iVBORw0KGgo=" }]
  await direct(id)
  checked(previews === 4 && photoWrites === 1 && saves === 1, "사진 저장 시 파일 선택기 생략")
  await isolated(id, async () => {
    const state = snapshot(id)
    const result = await call(request(id, input))
    checked(result.ok && result.data.overlaps.join() === "3,0" && result.data.review.join() === "2", "사전 실행")
    checked((await call(request(id, {rows:[[]]}))).error.code === "INVALID_INPUT", "빈 행 거절")
    checked(picks === 3 && saves === 1 && photoWrites === 1 && snapshot(id) === state && !/photo1|overlaps|rows|iVBOR/.test(history()), "이미지·행 미기록")
  })
} finally {
  delete globalThis.DocumentPicker
  delete globalThis.Photos
  delete globalThis.Image
  delete Data.fromPNG
  WebView.prototype.evaluateJavaScript = evaluate
  WebView.prototype.present = present
}
