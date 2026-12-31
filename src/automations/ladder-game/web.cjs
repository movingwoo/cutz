const { runInNewContext } = require("node:vm")
const { id, version } = require("./manifest.json")

module.exports = async ({ page, load, run, assert, pick, preview }) => {
  const code = await run('return installedFiles("ladder-game").find(([p])=>p.endsWith("/index.js"))[1].toRawString()')
  const viewport = page.viewportSize()
  const players = page.locator(".player"), trace = page.locator(".trace"), start = page.locator("#start")
  const results = () => page.locator(".player strong").allTextContents()
  let active, serial = 0
  await page.exposeFunction("ladderSignal", url => active.shouldAllowRequest({ url }))

  async function open() {
    let dismiss, shown, markup, presenting = false, closed = false
    const presented = new Promise(resolve => { shown = resolve })
    const calls = [], module = {}
    runInNewContext(code, {
      module,
      UUID: { string: () => "ladder-" + ++serial },
      WebView: class {
        async loadHTML(html) {
          active = this
          markup = html
          await load(html.replace("<script>", `<script>
            Object.defineProperty(document,"hidden",{configurable:true,value:true})
            window.requestAnimationFrame=()=>0
          `))
          await page.evaluate(() => {
            document.addEventListener("click", e => {
              if (e.target.tagName === "A") window.ladderSignal(e.target.href)
            }, true)
          })
        }
        evaluateJavaScript(source, callback) {
          assert.ok(!closed && !presenting && !callback)
          if (source.startsWith("editor[")) return page.evaluate("(" + source + ") === true")
          return page.evaluate(source)
        }
        present() {
          presenting = true
          shown()
          return new Promise(resolve => { dismiss = resolve })
        }
      },
    })
    const spec = module.exports
    const task = spec.interactive({
      id, settings: {},
      async execute(input, action) {
        assert.equal(calls.length, 0)
        assert.deepEqual({ ...action }, { kind: "submit", sequence: 1 })
        calls.push(input)
        const parsed = spec.validate(input)
        assert.ok(parsed.ok)
        const data = await spec.run(parsed.value, { id, settings: {}, random: () => 0 })
        return { ok: true, id, version, data }
      },
    })
    await Promise.race([presented, task.then(() => assert.fail("입력 화면 준비 실패"))])
    await start.evaluate(button => button.click())
    assert.equal(await page.evaluate(() => window.responses.length), 0)
    presenting = false
    await page.evaluate(() => {
      delete document.hidden
      document.dispatchEvent(new Event("visibilitychange"))
    })
    assert.ok(await start.isVisible() && await page.locator("#setup h1").isVisible())
    assert.equal(await page.locator("#setup h1").textContent(), "사다리 타기")
    assert.equal(await page.locator("#setup svg, #message").count(), 0)
    assert.equal(await page.locator("#list").getAttribute("placeholder"), "홍길동, 임꺽정, 장길산, 전우치")
    assert.equal(await page.locator("#people b").textContent(), "4명")
    assert.equal(await page.locator("#groups input").inputValue(), "당첨")
    assert.equal(await page.locator("#rest input").inputValue(), "꽝")
    assert.equal(await page.locator("#rest b").textContent(), "3명")
    assert.equal(calls.length, 0)
    return {
      markup,
      async submit(input) {
        await start.evaluate(button => { button.click(); button.click() })
        await page.locator("#board").waitFor({ state: "visible" })
        assert.deepEqual(calls, [input])
        assert.equal(await players.count(), input.names.length)
        assert.deepEqual(await page.locator("#starts label").allTextContents(), input.names)
        assert.equal(await page.locator("#ladder path:not(.trace)").count(), input.names.length)
        assert.deepEqual(await results(), [])
        assert.deepEqual(await page.locator("#goals span").allTextContents(), input.names.map(() => "?"))
      },
      async close(outcome, signals) {
        await page.waitForFunction(n => window.responses.length === n, signals, { polling: 20 })
        const urls = await page.evaluate(() => {
          window.dispatchEvent(new Event("pagehide"))
          return window.responses
        })
        assert.equal(new Set(urls).size, signals)
        assert.ok(urls.every(url => /^cutz-action:\/\/local\/ladder-\d+\/0$/.test(url)))
        assert.equal(await page.locator("body").textContent(), "")
        closed = true
        dismiss()
        assert.equal((await task).kind, outcome)
      },
    }
  }

  const fits = async () => {
    const boxes = await page.locator("#board header,#track,#players button,#all").evaluateAll(nodes =>
      nodes.flatMap(node => {
        const rect = node.getBoundingClientRect()
        return rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1 &&
          (!node.matches("button") || rect.height >= 44) ? [] : [node.outerHTML.slice(0, 70)]
      }))
    assert.deepEqual(boxes, [])
    assert.ok(await page.locator("#starts label, #goals span").evaluateAll(labels =>
      labels.every(label => label.scrollWidth <= label.clientWidth + 1 && label.scrollHeight <= label.clientHeight + 1)))
    assert.ok(await page.locator("#ladder").evaluate(node => node.getBoundingClientRect().height >= 80))
  }
  try {
    const empty = await open()
    await preview(id, empty.markup)
    await empty.close("cancelled", 0)

    const quick = await open()
    await quick.submit({ names: ["1번", "2번", "3번", "4번"], results: ["당첨", "꽝", "꽝", "꽝"] })
    await players.first().click()
    await quick.close("cancelled", 1)

    const game = await open()
    await pick("이름")
    const names = page.locator("#list")
    await preview(id + "-input", game.markup)
    for (const [value, error] of [["가,,나", "2번째"], ["가, 나, 가 ", "3번째"], ["가", "2~10명"]]) {
      await names.fill(value)
      assert.ok(await start.isDisabled())
      assert.ok((await page.locator("#error").textContent()).includes(error))
    }
    const participants = ["홍길동", "임꺽정", "장길산", "전우치"]
    await names.fill(participants.join(", "))
    await pick("결과 1 인원 늘리기")
    assert.equal(await page.locator("#rest b").textContent(), "2명")
    await page.locator("#add").click()
    assert.ok(await start.isDisabled())
    await page.getByLabel("결과 2", { exact: true }).fill("설거지")
    assert.ok(await page.locator("#add").isDisabled())
    await names.fill("민지,준호")
    assert.ok(await start.isDisabled())
    await names.fill("홍길동, 임꺽정\n장길산, 전우치")
    await game.submit({ names: participants, results: ["당첨", "당첨", "설거지", "꽝"] })
    await players.nth(1).evaluate(b => { b.click(); b.click() })
    assert.equal(await trace.evaluate(node => getComputedStyle(node).animationName), "trace")
    const route = await trace.getAttribute("d")
    await page.setViewportSize({ width: 740, height: 320 })
    await players.nth(1).locator("strong").waitFor()
    assert.equal(await trace.getAttribute("d"), route)
    assert.deepEqual(await results(), ["설거지"])
    assert.equal(await page.locator("#goals .open").textContent(), "설거지")
    await page.setViewportSize(viewport)
    await preview(id + "-board", game.markup)
    await page.evaluate(() => {
      document.querySelector(".player").click()
      document.querySelectorAll(".player")[3].click()
      document.querySelector("#all").click()
      document.querySelector("#all").click()
    })
    const opened = ["당첨", "설거지", "꽝", "당첨"]
    assert.deepEqual(await results(), opened)
    assert.equal(await page.locator("#all").textContent(), "확인 완료")
    // 두 위치에서 같은 이름을 다시 눌러도 매번 처음부터 같은 경로를 재생한다.
    for (const control of [players.nth(1), page.locator("#starts label").nth(1)]) {
      await control.tap()
      assert.equal(await trace.evaluate(node => getComputedStyle(node).animationName), "trace")
      assert.equal(await trace.getAttribute("d"), route)
      await page.locator(".trace:not(.moving)").waitFor()
      assert.deepEqual(await results(), opened)
      assert.equal(await page.locator("#tally").textContent(), "4 / 4명 확인")
    }
    await preview(id + "-replay", game.markup)
    await game.close("done", 2)

    await page.emulateMedia({ reducedMotion: "reduce" })
    for (const n of [2, 10]) {
      const list = await open()
      const names = n === 2 ? ["1번", "2번"] : [...participants, "신사임당", "세종", "이순신", "서희", "정약용", "김유신"]
      const labels = ["한식", "일식", "중식", "양식", "떡볶이", "아이스크림", "피자", "커피 사기", "핫도그", "오렌지"].slice(0, n)
      for (let i = 0; i < Math.abs(n - 4); i++) await pick(n > 4 ? "참가자 늘리기" : "참가자 줄이기")
      if (n === 10) {
        await pick("이름")
        await page.fill("#list", names.join(", "))
      }
      await pick("목록")
      await page.fill("#results", "통과")
      assert.ok(await start.isDisabled())
      await page.fill("#results", labels.join("\n"))
      await list.submit({ names, results: labels })
      for (const [width, height] of [[320, 532], [740, 320], [768, 1024]]) {
        await page.setViewportSize({ width, height })
        await fits()
      }
      for (let i = n - 1; i >= 0; i--) {
        await players.nth(i).click()
        assert.equal(await trace.evaluate(p => p.getPointAtLength(p.getTotalLength()).x), ((i + 1) % n) * 100 + 50)
        assert.equal(await page.evaluate(() => document.getAnimations().length), 0)
        assert.equal(await players.nth(i).locator("strong").textContent(), labels[(i + 1) % n])
      }
      await page.setViewportSize({ width: 320, height: 532 })
      await fits()
      assert.deepEqual(await results(), labels.slice(1).concat(labels[0]))
      assert.deepEqual(await page.locator("#goals span").allTextContents(), labels)
      await page.locator("#starts label").first().tap()
      assert.equal(await page.evaluate(() => document.getAnimations().length), 0)
      if (n === 10) await preview(id + "-ten", list.markup)
      await list.close("done", 2)
    }
  } finally {
    await page.setViewportSize(viewport)
    await page.emulateMedia({ reducedMotion: "no-preference" })
  }
}
