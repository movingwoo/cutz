const { webkit } = require("playwright")
const fs = require("node:fs")
const vm = require("node:vm")
const assert = require("node:assert/strict")
const dir = "dist/previews"
fs.mkdirSync(dir, { recursive: true })
;(async () => {
  const { harness, exportedFiles } = await import("./bundle.ts")
  const { ids, localDir, readJSON } = await import("../scripts/pipeline.ts")
  const list = await ids()
  const items = await Promise.all(
    list.map(async (id) => (await readJSON(localDir + "/modules/" + id + "/descriptor.json")).manifest),
  )
  const context = vm.createContext({ decodeBase64: (s) => Buffer.from(s, "base64") })
  const run = (source) => vm.runInContext("(async()=>{" + source + "})()", context)
  vm.runInContext(await harness(), context)
  await run(`seed(${JSON.stringify(await exportedFiles(localDir, list))});await setup(${JSON.stringify(items)})`)
  const browser = await webkit.launch()
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
    const failures = []
    page.on("pageerror", (e) => {
      failures.push(e.message)
      console.error(e.message)
    })
    page.setDefaultTimeout(5000)
    let markup,
      serial = 0
    await page.route("https://cutz.invalid/**", (route) =>
      route.fulfill({ contentType: "text/html; charset=utf-8", body: markup }),
    )
    const load = async (html) => {
      markup = html
      await page.goto("https://cutz.invalid/" + ++serial)
      await page.evaluate(() => {
        window.responses = []
        document.addEventListener(
          "click",
          (e) => {
            if (e.target.tagName === "A") {
              e.preventDefault()
              window.responses.push(e.target.href)
            }
          },
          true,
        )
      })
    }
    const pick = async (name) => page.getByRole("button", { name, exact: true }).click()
    const preview = async (name, html) => {
      fs.writeFileSync(dir + "/" + name + ".html", html)
      await page.screenshot({ path: dir + "/" + name + ".png" })
    }
    const menu = await run('await manage("탭 화면");return screens.at(-1)')
    await load(menu)
    assert.equal(await page.locator("nav button").count(), 4)
    await pick("내 단축어")
    for (const item of items) {
      await page.locator("main button").filter({ hasText: item.name }).click()
      assert.equal(await page.getByRole("button", { name: "실행", exact: true }).count(), 1)
      assert.equal(await page.locator("main").getByRole("button", { name: "업데이트", exact: true }).count(), 0)
      await pick("내 단축어")
    }
    await preview("manager", menu)
    // DOM에 결과가 있어도 WebKit이 뒷면을 위에 그릴 수 있다. 실제로 그려진 앞면을 비교한다.
    const { cardHTML } = await import("../src/sdk/ui/card.ts")
    const card = cardHTML({ title: "결과", text: "완료", buttons: ["닫기"] }, ["cutz-action://local/sample/0"])
    for (const motion of ["no-preference", "reduce"]) {
      await page.emulateMedia({ reducedMotion: motion })
      await load(card)
      await page.waitForFunction(() => !document.querySelector("button").disabled)
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)))
      const clip = await page.locator("article").boundingBox()
      assert.ok(clip && clip.width > 0 && clip.height > 0)
      const rendered = await page.screenshot({ clip })
      await page.locator("aside").evaluate((node) => {
        node.style.display = "none"
      })
      const front = await page.screenshot({ clip })
      assert.ok(rendered.equals(front), "결과 카드의 뒷면이 내용을 가립니다 · " + motion)
    }
    await page.emulateMedia({ reducedMotion: "no-preference" })
    for (const id of list) {
      const path = "src/automations/" + id + "/web.cjs"
      if (fs.existsSync(path)) await require("../" + path)({ page, run, pick, preview, load, assert })
    }
    assert.deepEqual(failures, [])
    console.log("WebKit OK", list.join(", "))
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
