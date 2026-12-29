module.exports = async ({ page, load, run, assert, preview, pick }) => {
  const board = (count, winners) => run(`
    const original = Math.random
    const evaluate = WebView.prototype.evaluateJavaScript
    let draws = 0
    try {
      WebView.prototype.evaluateJavaScript = async () => true
      Math.random = () => [0.9, 0.1][draws++ % 2]
      answers.push(["${count}", "${winners}"])
      const before = screens.length
      await direct("draw-lots")
      checked(screens.length === before + 1 && draws === ${count - 1}, "한 판과 한 화면")
      return screens.at(-1)
    } finally {
      Math.random = original
      WebView.prototype.evaluateJavaScript = evaluate
    }
  `)
  const cards = page.locator("#cards button")
  const labels = () => page.locator(".face strong").allTextContents()
  const finish = () => page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
  const responses = () => page.evaluate(() => window.responses.length)
  const viewport = page.viewportSize()
  try {
    const three = await board(3, 1)
    await load(three)
    assert.equal(await page.locator("html").getAttribute("data-ready"), "1")
    assert.equal(await page.locator("footer button").count(), 1)
    assert.deepEqual(await cards.allTextContents().then((all) => all.map((s) => s.trim())), ["1", "2", "3"])
    assert.deepEqual(await labels(), [])
    assert.equal(await page.getByRole("button", { name: /번 제비/ }).count(), 3)
    await cards.nth(1).evaluate((b) => {
      b.click()
      b.click()
    })
    assert.equal(await cards.nth(1).locator(".face").evaluate((n) => getComputedStyle(n).animationName), "unfold")
    await finish()
    assert.equal(await cards.nth(1).isDisabled(), true)
    assert.deepEqual(await labels(), ["당첨"])
    assert.equal(await responses(), 0)
    assert.equal(await page.locator(".back:visible").count(), 2)
    assert.equal(await page.locator("#count b").textContent(), "1")
    await preview("draw-lots", three)
    const revealed = await cards.nth(1).locator(".face").elementHandle()
    await pick("전체 확인")
    await finish()
    assert.ok(await revealed.evaluate((node) => node.isConnected))
    assert.deepEqual(await labels(), ["꽝", "당첨", "꽝"])
    assert.equal(await page.locator(".back:visible").count(), 0)
    assert.equal(await page.locator("button:enabled").count(), 0)
    assert.equal(await responses(), 1)

    // 한 장이 뒤집히는 동안 전체 확인을 연타해도 처음 번호와 결과를 유지한다.
    await load(three)
    await page.evaluate(() => {
      document.querySelector(".card").click()
      document.getElementById("all").click()
      document.getElementById("all").click()
    })
    await finish()
    assert.deepEqual(await labels(), ["꽝", "당첨", "꽝"])
    assert.equal(await responses(), 1)
    await load(three)
    await pick("1번 제비")
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")))
    assert.equal(await responses(), 0)
    assert.equal(await page.locator("body").textContent(), "")

    await page.emulateMedia({ reducedMotion: "reduce" })
    await load(await board(5, 2))
    for (const number of [5, 2, 1, 4, 3]) await pick(number + "번 제비")
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0)
    assert.equal((await labels()).filter((s) => s === "당첨").length, 2)
    assert.equal(await responses(), 1)
    assert.equal(await page.locator("#all").isDisabled(), true)

    for (const count of [2, 3, 5, 13, 20]) {
      const html = await board(count, count - 1)
      await load(html)
      const verifyFit = async () => {
        await page.waitForFunction(() => {
          const all = document.getElementById("all").getBoundingClientRect()
          const deck = document.getElementById("cards").getBoundingClientRect()
          return all.bottom <= innerHeight + 1 && [...document.querySelectorAll(".card")].every((card) => {
            const box = card.getBoundingClientRect()
            return box.width >= 44 && box.left >= 0 && box.right <= innerWidth &&
              box.top >= deck.top - 1 && box.bottom <= deck.bottom + 1 && box.bottom <= all.top
          })
        })
      }
      await page.setViewportSize({ width: 320, height: 532 })
      await verifyFit()
      assert.equal(await cards.count(), count)
      await pick("전체 확인")
      assert.equal(await page.evaluate(() => document.getAnimations().length), 0)
      const results = await labels()
      assert.equal(results.filter((s) => s === "당첨").length, count - 1)
      for (const [width, height] of [[740, 320], [768, 1024]]) {
        await page.setViewportSize({ width, height })
        await verifyFit()
        assert.deepEqual(await labels(), results)
        assert.equal(await responses(), 1)
      }
    }
  } finally {
    await page.setViewportSize(viewport)
    await page.emulateMedia({ reducedMotion: "no-preference" })
  }
}
