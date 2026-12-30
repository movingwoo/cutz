const id = "photo-mosaic", name = "Cutz 모자이크 도구"
const input = { width: 350, height: 740, blockSize: 117, regions: [{ x: -5, y: 20, width: 60, height: 50 }] }
const history = () => files.get(root + "logs/runs.json")?.toRawString()
const before = history()
const evaluate = WebView.prototype.evaluateJavaScript, present = WebView.prototype.present
let picks = 0, saves = 0, dismiss, submit = false
try {
  globalThis.Photos = {
    async fromLibrary() { return ++picks === 1 ? null : "original" },
    save(image) {
      checked(image.getBytes().join() === "137,80,78,71,13,10,26,10", "처리한 사진만 저장")
      saves++
    },
  }
  globalThis.Image = { fromData: data => data }
  Data.fromPNG = image => ({ toBase64String: () => image })
  const count = screens.length
  await direct(id)
  checked(picks === 1 && screens.length === count && before === history(), "선택 취소 후 기록·화면 없음")

  WebView.prototype.evaluateJavaScript = async () => false
  await manage("단축어", expectedListName(name) + " · 연동", "실행")
  checked(events.at(-1).includes("저장하지 않았습니다") && before === history(), "기본 메뉴 안내")
  WebView.prototype.present = function (fullscreen) {
    checked(fullscreen === true, "드래그용 전체 화면")
    if (!submit) return Promise.resolve()
    return new Promise(resolve => {
      dismiss = resolve
      const url = screens.at(-1).match(/cutz-action:\/\/local\/[\w-]+\/0/)[0]
      checked(!this.shouldAllowRequest({ url }), "응답 링크 탐색 차단")
    })
  }
  let saveURL
  WebView.prototype.evaluateJavaScript = async function (code, callback) {
    if (code.startsWith("take(")) {
      if (saveURL) return input
      saveURL = JSON.parse(code.slice(5, -1))
      return "ready"
    }
    if (code.includes('editor["load"]')) {
      checked(saveURL && !callback && code.includes('"original",true'), "준비 신호 후 사진 한 장 동기 전달")
      checked(!this.shouldAllowRequest({ url: saveURL }), "저장 링크 탐색 차단")
    }
    if (code.includes('editor["encode"]')) {
      checked(!callback && code.includes('"width":55'), "원본 경계로 자른 좌표 전달")
      return "iVBORw0KGgo="
    }
    if (code.includes('editor["finish"]')) dismiss()
    return true
  }
  await direct(id)
  checked(history() === before && saves === 0, "편집 중 닫으면 저장하지 않음")
  submit = true
  await manage("단축어", expectedListName(name) + " · 연동", "실행")
  checked(picks === 4 && saves === 1, "매번 한 장만 선택하고 저장 요청은 한 번")
  checked(!screens.at(-1).includes('"original"') && !screens.at(-1).includes("PNG 내보내기"), "원본과 화면 분리")
  await isolated(id, async () => {
    const state = snapshot(id)
    const result = await call(request(id, input))
    checked(result.ok && result.data.regions[0].width === 55 && result.data.blockSize === 117, "사전 호출")
    checked((await call(request(id, { ...input, regions: [] }))).error.code === "INVALID_INPUT", "빈 선택 거절")
    checked(snapshot(id) === state && picks === 4 && saves === 1, "사전 호출은 사진·파일 접근 없음")
    checked(!/regions|original|iVBOR/.test(history()), "이미지·영역 미기록")
  })
} finally {
  delete globalThis.Image
  delete globalThis.Photos
  delete Data.fromPNG
  WebView.prototype.evaluateJavaScript = evaluate
  WebView.prototype.present = present
}
