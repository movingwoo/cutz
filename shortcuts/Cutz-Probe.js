// Scriptable의 인라인 JavaScript와 앱 편집기에 같은 코드를 붙여 넣는다.
// 두 환경 모두 같은 값을 사용한다. 두 번째 저장 위치를 시험할 때만 "documents"로 바꾼다.
const locationName = "library"
const fm = FileManager.local()
const base = locationName === "library" ? fm.libraryDirectory() : fm.documentsDirectory()
const root = fm.joinPath(base, "CutzProbe")
const pathOf = name => fm.joinPath(root, name)
const file = pathOf("probe.js")
const lock = pathOf("probe.lock")
const last = pathOf("last.json")
const param = args.shortcutParameter
const inputType = param == null ? String(param) :
  param === "" ? "empty-string" : Array.isArray(param) ? "list" : typeof param

function failure(code) {
  return { ok: false, inputType, error: { code } }
}

async function message(title, text) {
  const alert = new Alert()
  alert.title = title
  alert.message = text
  alert.addAction("확인")
  await alert.presentAlert()
}

function source(token) {
  return "// " + token + "\n" +
    "module.exports = { filename: module.filename, main: async input => ({" +
    'token: "' + token + '", text: input.text || "", notify: input.batteryPercent >= 80' +
    "}) }\n"
}

// 기기에서 생성한 고정 코드와 바이트 단위로 일치하는 파일만 불러온다.
function loadProbe() {
  const token = fm.readString(file).slice(3, 11)
  if (!/^[a-fA-F0-9]{8}$/.test(token)) throw new Error("FILE_MISMATCH")
  const actual = fm.read(file).getBytes()
  const expected = Data.fromString(source(token)).getBytes()
  if (actual.length !== expected.length || actual.some((b, i) => b !== expected[i])) {
    throw new Error("FILE_MISMATCH")
  }
  const loaded = importModule(file)
  if (loaded.filename !== file) throw new Error("PATH_MISMATCH")
  if (typeof loaded.main !== "function") throw new Error("NO_MAIN")
  return loaded
}

async function check(input, hold = false) {
  if (!fm.fileExists(file)) return failure("NO_FILE")
  const owner = UUID.string()
  const ticket = pathOf(owner + ".tmp")
  fm.writeString(ticket, owner)
  let acquired = false
  let loaded
  try {
    try {
      fm.copy(ticket, lock)
    } catch (error) {
      if (!fm.fileExists(lock)) throw error
      return failure("BUSY")
    }
    if (fm.readString(lock) !== owner) return failure("BUSY")
    acquired = true
    loaded = loadProbe()
    // 점검 전용이다. 실제 Manager는 사용자 입력을 기다리기 전에 잠금을 푼다.
    if (hold) {
      await message("잠금 유지 중", "다른 호출에서 BUSY를 확인한 뒤 확인을 누르세요.")
      if (!fm.fileExists(lock) || fm.readString(lock) !== owner) return failure("LOCK_LOST")
    }
  } finally {
    if (acquired && fm.fileExists(lock) && fm.readString(lock) === owner) fm.remove(lock)
    if (fm.fileExists(ticket)) fm.remove(ticket)
  }
  const data = await loaded.main(input)
  return { ok: true, inputType, locationName, data }
}

async function run(param) {
  if (param === "cutz-probe") return check({})
  if (inputType !== "object" || Object.keys(param).sort().join(",") !== "id,input,op,schema" ||
      param.schema !== 1 || param.op !== "run" || param.id !== "cutz-probe") {
    return failure("INVALID_INPUT")
  }
  const input = param.input
  if (!input || typeof input !== "object" || Array.isArray(input) ||
      typeof input.text !== "string" || !input.text.trim() ||
      !Number.isFinite(input.batteryPercent) || input.batteryPercent < 0 || input.batteryPercent > 100) {
    return failure("INVALID_INPUT")
  }
  return check(input)
}

async function multiline() {
  const web = new WebView()
  await web.loadHTML('<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<p>우유와 사과를 두 줄로 입력하고 화면을 닫으세요.</p>' +
    '<textarea id="items" rows="5" style="width:95%;font-size:20px"></textarea>')
  await web.present()
  const text = await web.evaluateJavaScript('document.getElementById("items").value', false)
  if (text === "") return
  if (text !== "우유\n사과") return message("줄바꿈 확인 실패", "우유와 사과만 두 줄로 입력하세요.")
  const result = await check({ text })
  if (result.ok && result.data.text !== text) return message("줄바꿈 확인 실패", "모듈 반환값이 달라졌습니다.")
  return show(result)
}

async function show(result) {
  if (!result.ok) return message("점검 실패", result.error.code)
  return message("확인 성공", locationName + "\n파일 번호 " + result.data.token)
}

async function manage() {
  const menu = new Alert()
  menu.title = "Cutz 기기 점검"
  menu.message = locationName + " / " + inputType
  const actions = ["파일 준비", "기존 파일 확인", "여러 줄 입력", "잠금 유지", "마지막 호출 확인", "점검 파일 정리"]
  for (const action of actions) menu.addAction(action)
  menu.addCancelAction("취소")
  const choice = await menu.presentSheet()
  if (choice === 0) {
    if (!fm.fileExists(root)) fm.createDirectory(root, true)
    if (!fm.fileExists(file)) fm.writeString(file, source(UUID.string().slice(0, 8)))
    return show(await check({}))
  }
  if (choice === 1) return show(await check({}))
  if (choice === 2) return multiline()
  if (choice === 3) return show(await check({}, true))
  if (choice === 4) {
    return message("최근 성공한 외부 호출", fm.fileExists(last) ? fm.readString(last) : "기록 없음")
  }
  if (choice === 5 && fm.fileExists(root)) {
    const confirm = new Alert()
    confirm.title = "점검 파일을 지울까요?"
    confirm.message = "다른 점검을 모두 끝낸 후 실행하세요. CutzProbe 폴더의 점검 파일만 지웁니다."
    confirm.addDestructiveAction("지우기")
    confirm.addCancelAction("취소")
    if (await confirm.presentAlert() !== 0) return
    for (const name of fm.listContents(root)) {
      if (["probe.js", "probe.lock", "last.json"].includes(name) || /^[a-f0-9-]{36}\.tmp$/i.test(name)) {
        fm.remove(pathOf(name))
      }
    }
  }
}

if (param == null) {
  try {
    await manage()
  } catch (error) {
    await message("점검 실패", String(error))
  }
} else {
  let result
  try {
    result = await run(param)
    if (result.ok) {
      // 잠금 화면에서 호출된 시각을 나중에 확인한다. 입력 내용은 기록하지 않는다.
      fm.writeString(last, JSON.stringify({ time: new Date().toISOString(), token: result.data.token }))
    }
  } catch (error) {
    result = failure("PROBE_FAILED")
    result.error.message = String(error)
  }
  Script.setShortcutOutput(result)
}
Script.complete()
