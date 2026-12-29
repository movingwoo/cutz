module.exports = async ({ page, load, run, assert, preview, pick }) => {
  const [winner, other] = await run(`
    const random = Math.random
    const samples = [0.9, 0.1]
    Math.random = () => samples.shift()
    await direct("draw-lots", "2번", "1번", -1)
    Math.random = random
    return screens.slice(-2)
  `)
  assert.doesNotMatch(winner, /꽝|1번 제비|3번 제비/)
  assert.doesNotMatch(other, /당첨|2번 제비|3번 제비/)
  await load(winner)
  const animation = () => page.locator("article").evaluate((node) => getComputedStyle(node).animationName)
  assert.equal(await animation(), "flip")
  assert.equal(await page.locator("h1").textContent(), "2번 제비")
  assert.equal(await page.locator("strong").textContent(), "당첨")
  await page.waitForFunction(() => !document.querySelector("button").disabled)
  assert.equal(await page.locator("aside").isVisible(), false)
  assert.equal(await page.locator("strong").isVisible(), true)
  await preview("draw-lots", winner)
  await page.getByRole("button", { name: "다음 사람" }).evaluate((b) => {
    b.click()
    b.click()
  })
  assert.equal(await page.evaluate(() => window.responses.length), 1)
  assert.equal(await page.locator("main").textContent(), "화면을 닫아 주세요.")
  assert.doesNotMatch(await page.content(), /당첨|꽝|2번 제비/)

  await page.emulateMedia({ reducedMotion: "reduce" })
  await load(other)
  assert.equal(await animation(), "none")
  assert.equal(await page.locator("h1").textContent(), "1번 제비")
  assert.equal(await page.locator("strong").textContent(), "꽝")
  assert.equal(await page.locator("aside").isVisible(), false)
  assert.equal(await page.locator("strong").isVisible(), true)
  await pick("판 취소")
  assert.match(await page.evaluate(() => window.responses[0]), /\/1$/)
  assert.doesNotMatch(await page.content(), /당첨|꽝|제비/)
  await load(other)
  await page.evaluate(() => window.dispatchEvent(new Event("pagehide")))
  assert.doesNotMatch(await page.content(), /꽝|1번 제비/)
  await page.emulateMedia({ reducedMotion: "no-preference" })
}
