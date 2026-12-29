const { webkit } = require("playwright")
const fs = require("fs"),
  vm = require("vm"),
  assert = require("node:assert/strict")
const read = (p) => fs.readFileSync(p, "utf8")
const dir = "dist/previews"
fs.mkdirSync(dir, { recursive: true })
;(async () => {
  const browser = await webkit.launch()
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  })
  page.setDefaultTimeout(8000)
  const screenshots = async (n) => await page.screenshot({ path: dir + "/" + n + ".png" })
  const errors = [],
    files = [],
    opened = []
  page.on("pageerror", (e) => errors.push(e.message))
  const pick = async (t) => page.getByRole("button", { name: t, exact: true }).first().click()
  const modal = async (t) => page.getByRole("dialog").getByRole("button", { name: t, exact: true }).click()
  const see = async (t) => page.getByText(t, { exact: true }).first().waitFor()
  let close, opening, markup, tapped = false
  const load = async (html) => {
    markup = html
    await page.setContent(html)
  }
  const present = (fullscreen) => {
    opening = (async () => {
      assert.equal(fullscreen, false)
      assert.ok(await page.locator("#app h1").isVisible())
      assert.equal(await page.locator("nav button").count(), 4)
      // 표시 직전에 새 문서로 교체한다. 앱의 원본 HTML에는 비어 있는 컨테이너만 있다.
      await page.goto("about:blank")
      await page.setContent(markup)
      assert.equal(await page.locator("#app h1").count(), 0)
    })()
    return new Promise((resolve) => (close = resolve))
  }
  const evaluate = async (source, callback) => {
    if (!callback) return page.evaluate(source)
    await opening
    if (opening && !tapped && source.includes("port.notify=function")) {
      // 새 문서를 복구한 뒤 실제 응답 연결보다 터치가 빨라도 첫 선택을 보존한다.
      assert.ok(await page.locator("#app h1").isVisible())
      await pick("새로고침")
      tapped = true
    }
    return page.evaluate("new Promise((completion)=>{" + source + "})")
  }
  const mock = read("tests/fixtures/scriptable.js")
  const ids = []
  const downloads = []
  async function start(code) {
    await page.goto("about:blank")
    close = opening = undefined
    tapped = false
    const job = vm.runInNewContext(
      mock +
        `
 WebView.prototype.loadHTML=load
 WebView.prototype.present=present
 WebView.prototype.evaluateJavaScript=evaluate
 Request.prototype.load=async function(){
   this.response={statusCode:200}
   return Data.fromBase64String(download(this.url))
 }
 const Safari={open:openURL}
 const Pasteboard={copyString:copyID}
 const DocumentPicker={exportData:save}
 class CallbackURL{
   addParameter(){}
   async open(){return {result:"Cutz 목록 확인\\n입력 시험\\n기본 시험"}}
 }
 async function runInline(){${code}}
 args.queryParameters={menu:"web"}
 call(undefined)`,
      {
        decodeBase64: (value) => Array.from(Buffer.from(value, "base64")),
        load,
        present,
        evaluate,
        download: (url) => {
          const path = new URL(url).pathname.split("/").at(-1)
          assert.match(path, /^(registry\.json|[0-9a-f]{64}\.js)$/)
          downloads.push(path)
          return fs.readFileSync("install/updates/" + path, "base64")
        },
        openURL: (x) => opened.push(x),
        copyID: (id) => ids.push(id),
        save: async (d, n) => {
          files.push(n)
          const expected = "Cutz 모듈.shortcut"
          assert.ok(fs.readFileSync("dist/dev/Shortcuts/" + expected).equals(Buffer.from(d.bytes)))
          return [n]
        },
      }
    )
    await page.waitForFunction(() => window.cutzReply?.notify && !document.querySelector("#app").inert)
    await opening
    assert.ok(tapped && close)
    return async () => {
      close()
      await job
    }
  }
  try {
    const finish = await start(read("dist/dev/standalone.js"))
    const modules = JSON.parse(read("dist/dev/CutzDev/v0.0.1/registry.json")).modules
    if (!modules.length) await see("등록된 모듈이 없습니다.")
    const checkHeader = async () => {
      assert.deepEqual(await page.locator("#app h1").allTextContents(), ["Cutz Manager"])
      assert.equal(await page.getByRole("button", {name: /Cutz Manager|목록 확인|이름 확인|실행 기록|개발 (파일|모듈) 가져오기/}).count(), 0)
    }
    assert.equal(await page.locator("article").count(), modules.length)
    await checkHeader()
    await screenshots("home")
    await pick("내 단축어")
    await see("추가한 단축어가 없습니다")
    await checkHeader()
    await screenshots("mine")
    await pick("둘러보기")
    await page.setViewportSize({ width: 820, height: 1000 })
    await screenshots("tablet")
    await page.emulateMedia({ colorScheme: "dark" })
    await page.setViewportSize({ width: 320, height: 700 })
    await screenshots("dark")
    assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
    const conch = modules.find((item) => item.id === "magic-conch")
    if (conch) {
      await page.emulateMedia({ reducedMotion: "no-preference" })
      await pick(conch.name)
      await see("전지전능한 마법의 소라고둥님이 대답해주신다")
      await see("추가됨")
      await screenshots("detail")
      if (conch.iCloudURL) {
        assert.equal(await page.getByText(/모듈 ID 복사|가져오기 질문/).count(), 0)
        await pick("받기")
        await see("추가 확인")
        await screenshots("add")
        assert.deepEqual(opened.splice(0), [conch.iCloudURL])
        assert.deepEqual(ids, [])
        assert.deepEqual(files, [])
        await pick("추가 확인")
      } else await pick("추가됨")
      await modal("추가됨")
      await modal("설치")
      if (conch.iCloudURL) {
        await modal("단축어 추가 화면 열기")
        assert.deepEqual(opened.splice(0), [conch.iCloudURL])
      } else await modal("확인")
      await pick("Manager에서 실행")
      const question = page.locator("textarea")
      assert.equal(await question.inputValue(), "마법의 소라고둥님, ")
      await modal("취소")
      await pick("Manager에서 실행")
      await question.fill("오늘 야식 먹어도 될까요?")
      await page.getByRole("dialog").getByRole("button", { name: "실행", exact: true }).evaluate((button) => {
        button.click()
        button.click()
      })
      const answer = page.getByRole("dialog").locator("img")
      await answer.waitFor()
      const resultDialog = page.getByRole("dialog", { name: conch.name, exact: true })
      assert.equal(await resultDialog.count(), 1)
      assert.equal(await resultDialog.getByRole("heading").count(), 0)
      assert.equal(await answer.count(), 1)
      assert.match(await answer.getAttribute("alt"), /^(아니|안돼|그래|응)\.$/)
      assert.equal(await answer.evaluate((e) => e.naturalWidth), 629)
      assert.equal(await answer.evaluate((e) => getComputedStyle(e.parentElement, "::before").animationName), "uncover")
      await screenshots("conch-manager")
      await modal("확인")
      await pick("Manager에서 실행")
      await modal("취소")
    }
    await finish()

    if (conch) {
      const { imagePage } = await import("../src/platform/image.ts")
      const { run } = await import("../src/automations/magic-conch/index.ts")
      let image
      const data = run({ text: "질문" }, { setImage: (value) => { image = value } })
      fs.writeFileSync(dir + "/magic-conch.html", imagePage(conch.name, data.text, image))
      const show = async (view) => {
        await page.goto("about:blank")
        await page.setContent(imagePage(conch.name, data.text, view))
      }
      await page.setViewportSize({ width: 390, height: 844 })
      await page.context().setOffline(true)
      await page.emulateMedia({ reducedMotion: "no-preference" })
      await show(image)
      const photo = page.getByRole("img", { name: data.text, exact: true })
      await photo.waitFor()
      assert.equal(await page.getByRole("main", { name: conch.name, exact: true }).count(), 1)
      assert.equal(await page.getByRole("heading").count(), 0)
      const frame = page.locator("figure")
      const foam = await frame.evaluate((el) => {
        const style = getComputedStyle(el, "::after")
        return { animation: style.animationName, layers: style.backgroundImage.match(/data:image\/svg\+xml/g)?.length }
      })
      assert.deepEqual(foam, { animation: "rise", layers: 5 })
      await frame.evaluate(async (el) => {
        await Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished))
      })
      assert.equal(await frame.evaluate((el) => {
        const style = getComputedStyle(el, "::before")
        return new DOMMatrix(style.transform).m42 >= parseFloat(style.height)
      }), true)
      await screenshots("conch-answer")
      await page.emulateMedia({ reducedMotion: "reduce" })
      await show(image)
      await photo.waitFor()
      assert.equal(await frame.evaluate((el) => getComputedStyle(el, "::before").content), "none")
      assert.equal(await frame.evaluate((el) => getComputedStyle(el, "::after").content), "none")
      await show({ jpeg: image.jpeg })
      await page.getByRole("heading", { name: conch.name, exact: true }).waitFor()
      await show({ ...image, jpeg: "invalid" })
      await see(data.text)
      assert.equal(await page.locator("img").count(), 0)
      await page.context().setOffline(false)
    }
    const closePublic = await start(read("install/Cutz Test.js"))
    await pick("업데이트")
    await checkHeader()
    const count = downloads.length
    await pick("GitHub 업데이트 확인")
    await page.getByRole("dialog").getByText(/설치한 항목이 모두 최신/).waitFor()
    assert.deepEqual(downloads.slice(count), ["registry.json"])
    await modal("확인")
    await closePublic()
    const { testBundle } = await import("./fixtures/modules.ts")
    await page.emulateMedia({ colorScheme: "light", reducedMotion: "no-preference" })
    await page.setViewportSize({ width: 390, height: 844 })
    const finishFixture = await start(await testBundle())
    await see("입력 시험")
    await pick("입력 시험")
    await pick("받기")
    await modal("파일 저장 · ID 복사")
    await page
      .getByRole("dialog")
      .getByText(/test-text/)
      .waitFor()
    await modal("확인")
    await pick("추가 확인")
    await modal("추가됨")
    await modal("설치")
    await modal("확인")
    await pick("Manager에서 실행")
    await page.locator("textarea").fill("하나\n둘")
    await modal("실행")
    await see("하나\n둘")
    await modal("확인")
    await pick("단축어 앱에서 편집")
    await pick("내 단축어")
    await see("추가 확인 · 0.0.1")
    await checkHeader()
    await pick("둘러보기")
    await pick("모듈")
    await pick("기본 시험")
    await pick("받기")
    await modal("파일 저장 · ID 복사")
    await modal("확인")
    await pick("추가 확인")
    await modal("취소")
    await pick("추가 대기 취소")
    await modal("대기 취소")
    await see("추가됨")
    await pick("추가됨")
    await modal("추가됨")
    await modal("설치")
    await modal("확인")
    await see("추가 확인 · 0.0.1")
    await pick("실행")
    await modal("실행")
    await pick("돌아가기")
    await pick("전체")
    await pick("설정 시험")
    await pick("받기")
    await modal("파일 저장 · ID 복사")
    await modal("확인")
    await pick("추가 확인")
    await modal("추가됨")
    await modal("설치")
    await page.getByRole("spinbutton").fill("82")
    await modal("확인")
    await modal("확인")
    await pick("설정 변경")
    await modal("취소")
    await pick("업데이트")
    await pick("새로고침")
    await pick("설정")
    await checkHeader()
    await pick("설치 상태 점검")
    await page
      .getByRole("dialog")
      .getByText(/기본 시험 단축어 · 추가 확인/)
      .waitFor()
    await modal("실행 기록")
    await page.getByRole("dialog").getByText(/test-text · 0.0.1 · 성공/).waitFor()
    await modal("기록 지우기")
    await modal("취소")
    await pick("내 단축어")
    await pick("기본 시험")
    await pick("추가 상태 초기화")
    await modal("취소")
    await pick("둘러보기")
    const search = page.getByRole("searchbox")
    await search.fill("입력 시험")
    assert.equal(await page.locator("article").count(), 1)
    await search.fill("")
    await page.emulateMedia({ colorScheme: "dark" })
    await page.setViewportSize({ width: 320, height: 700 })
    for (let i = 0; i < 18; i++) {
      await pick("설정")
      await pick("내 단축어")
      await pick("둘러보기")
    }
    assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
    assert.deepEqual(errors, [])
    await finishFixture()
    assert.deepEqual(files, ["입력 시험.shortcut", "기본 시험.shortcut", "설정 시험.shortcut"])
    assert.deepEqual(ids, ["test-text", "test-basic", "test-value"])
    assert.deepEqual(opened, [
      "shortcuts://open-shortcut?name=" + encodeURIComponent("입력 시험"),
      "shortcuts://run-shortcut?name=" + encodeURIComponent("기본 시험"),
    ])
    console.log("WebKit integration OK", files, opened)
  } catch (e) {
    console.error(String(e).slice(0, 420), errors, (await page.locator("body").innerText()).slice(-340))
    await screenshots("failure")
    process.exitCode = 1
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.log(String(e).slice(0, 430))
  process.exitCode = 1
})
