const { runInNewContext } = require("node:vm")
const { unzlibSync } = require("fflate")
const { version } = require("./manifest.json")

// 고정 메뉴와 입력창을 두고 서로 다른 위치에서 같은 대화를 캡처한다.
function samples({ starts, width, height }) {
  const c = document.createElement("canvas")
  c.width = width
  c.height = height
  const ctx = c.getContext("2d")
  return starts.map((start) => {
    ctx.fillStyle = "#eef2f8"
    ctx.fillRect(0, 0, width, height)
    ctx.font = "16px system-ui"
    ctx.fillStyle = "#253052"
    ctx.fillText("산책 모임", 20, 37)
    ctx.fillText("10:" + (12 + Math.floor(start / 400)), width - 72, 20)
    ctx.fillStyle = "white"
    ctx.roundRect(16, height - 46, width - 32, 36, 14)
    ctx.fill()
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 60, width, height - 120)
    ctx.clip()
    ctx.fillStyle = "#f9faff"
    ctx.fillRect(0, 0, width, height)
    ctx.translate(0, 60 - start)
    const lines = ["주말에 산책 어때요?", "좋아요! 몇 시에 만날까요?", "오전 10시 공원 입구에서 만나요.", "물도 챙겨 갈게요."]
    for (let i = Math.floor(start / 80); i * 80 < start + height; i++) {
      const x = i % 2 ? width - 290 : 14
      ctx.beginPath()
      ctx.fillStyle = i % 2 ? "#3575da" : "#e5efff"
      ctx.roundRect(x, i * 80 + 15, 273, 50, 14)
      ctx.fill()
      ctx.fillStyle = i % 2 ? "white" : "#142943"
      ctx.fillText((i + 1) + ". " + lines[i % lines.length], x + 12, i * 80 + 45)
    }
    ctx.restore()
    ctx.beginPath()
    return c.toDataURL().split(",")[1]
  })
}

module.exports = async ({ page, run, load, pick, assert, preview }) => {
  const id = "stitch-screenshots"
  const source = await run('return installedFiles("stitch-screenshots").find(([path])=>path.endsWith("/index.js"))[1].toRawString()')
  const viewport = page.viewportSize()
  let active, serial = 0
  await page.exposeFunction("imageRequest", url => active.shouldAllowRequest({ url }))

  const capture = (starts, width = 390, height = 744) => page.evaluate(samples, { starts, width, height })

  // 실제 번들의 파일 입출력과 창 표시만 대체하고 이미지 처리와 응답은 WebKit에서 실행한다.
  const photos = images => images.map((data, i) => ({
    name: (i + 1) + "번 <캡처>.png", mimeType: "image/png", buffer: Buffer.from(data, "base64"),
  }))
  async function open(images = [], denied = false) {
    let dismiss, ready, markup, visible = false, ended = false
    const shown = new Promise(resolve => { ready = resolve })
    const closed = new Promise(resolve => { dismiss = resolve })
    const writes = [], photoRequests = [], calls = [], module = {}
    runInNewContext(source, {
      module,
      UUID: { string: () => "image-" + ++serial },
      Data: { fromBase64String: data => data },
      Image: { fromData: data => ({ data }) },
      Photos: {
        save(image) {
          photoRequests.push(image.data)
          if (denied) throw Error("denied")
        },
      },
      DocumentPicker: {
        async exportData(data, name) { writes.push(data); return [name] },
      },
      WebView: class {
        async loadHTML(html) {
          markup = html
          active = this
          await load(html)
          await page.evaluate(() => {
            document.addEventListener("click", event => {
              if (event.target.tagName !== "A") return
              event.preventDefault()
              window.imageRequest(event.target.href)
            }, true)
          })
        }
        evaluateJavaScript(code, callback) {
          assert.equal(ended, false, "닫은 화면에 요청하지 않는다")
          if (visible) assert.equal(callback, false, "입력을 기다리는 WebView 콜백 금지")
          return page.evaluate(callback ? "new Promise(completion=>{" + code + "})" : code)
        }
        present() { visible = true; ready(); return closed }
      },
    })
    const spec = module.exports
    const task = spec.interactive({
      id, settings: {},
      async execute(input, action) {
        const validated = spec.validate(input)
        assert.ok(validated.ok)
        const data = await spec.run(validated.value, { id, settings: {} })
        calls.push({ data, action })
        return { ok: true, id, version, data }
      },
    })
    await Promise.race([shown, task.then(() => assert.fail("화면을 열지 못했습니다."))])
    assert.equal(await page.locator("#picker").getAttribute("accept"), "image/*")
    if (images.length) {
      const [chooser] = await Promise.all([page.waitForEvent("filechooser"), pick("사진 선택")])
      assert.equal(chooser.isMultiple(), true)
      await chooser.setFiles(photos(images))
      await page.locator("#order").waitFor()
    }
    return {
      calls, markup, photoRequests,
      async end(save) {
        if (save) {
          await page.locator("#save").evaluate(b => { b.click(); b.click() })
          await page.waitForFunction(() => document.querySelector("#progress h1").textContent === "PNG 준비 완료", null, { timeout: 30000 })
        }
        assert.equal(writes.length, 0)
        await page.evaluate(() => window.dispatchEvent(new Event("pagehide")))
        ended = true
        dismiss()
        assert.equal((await task).kind, save || (!denied && photoRequests.length) ? "done" : "cancelled")
        assert.equal(writes.length, save ? 1 : 0)
        assert.equal(await page.locator("body").textContent(), "")
        return writes[0]
      },
    }
  }

  const merge = async () => {
    await page.locator("#merge").evaluate(b => { b.click(); b.click() })
    await page.locator("#preview").waitFor()
  }
  const size = () => page.locator("#size").textContent()
  const dimensions = png => {
    const buf = Buffer.from(png, "base64")
    return [buf.readUInt32BE(16), buf.readUInt32BE(20)]
  }
  try {
    const images = await capture([0, 403, 809])
    const initial = await open()
    assert.ok(await page.getByRole("button", { name: "사진 선택", exact: true }).isVisible())
    assert.equal(await page.locator("#message").textContent(), "최대 10장까지 병합 가능")
    assert.ok(await page.locator("#choose + #single").isVisible())
    assert.equal(await page.locator("#single").textContent(), "한 장씩 선택")
    assert.equal(await page.locator("#start details").count(), 0)
    await initial.end(false)
    assert.equal(initial.calls.length, 0)
    const invalid = await open()
    const input = page.locator("#picker")
    await preview(id + "-photos", invalid.markup)
    for (const selection of [[images[0]], Array(11).fill(images[0])]) {
      await input.setInputFiles(photos(selection))
      assert.match(await page.locator("#problem").textContent(), /2~10장/)
    }
    for (const [width, height] of [[392, 744], [390, 280]]) {
      await input.setInputFiles(photos([images[0], ...await capture([100], width, height)]))
      await page.locator("#problem").filter({ hasText: width + "×" + height }).waitFor()
      assert.match(await page.locator("#problem").textContent(), /2번.*너비 또는 방향/)
      assert.equal(await page.locator("#files li").count(), 0)
    }
    await input.setInputFiles(photos(images))
    await page.locator("#order").waitFor()
    const [reselect] = await Promise.all([page.waitForEvent("filechooser"), pick("다시 선택")])
    await reselect.setFiles([])
    assert.equal(await page.locator("#files li").count(), 3)
    await invalid.end(false)
    assert.equal(invalid.calls.length, 0)

    const first = await open([images[1], images[0], images[2]])
    assert.equal(await page.locator("#order header p").textContent(), "위에서 아래 순서로 정렬")
    await pick("2번 위로")
    assert.deepEqual(await page.locator("#files strong").allTextContents(), ["2번 <캡처>.png", "1번 <캡처>.png", "3번 <캡처>.png"])
    await merge()
    assert.equal(first.calls.length, 1)
    assert.equal(await size(), "390×1553px")
    await pick("1·2 자동")
    assert.equal(await page.locator("#controls p").count(), 0)
    assert.equal(await page.locator(".seam").evaluate(el => getComputedStyle(el, "::after").borderTopStyle), "dashed")
    await preview(id, first.markup)
    for (const [width, height] of [[320, 532], [740, 320], [768, 1024]]) {
      await page.setViewportSize({ width, height })
      assert.ok(await page.evaluate(() =>
        document.body.scrollWidth <= innerWidth && document.body.scrollHeight <= innerHeight &&
        document.getElementById("scroll").clientHeight > 40 &&
        document.getElementById("apply").getBoundingClientRect().bottom <= innerHeight + 1))
    }
    await page.setViewportSize(viewport)
    await pick("미리보기")
    const png = await first.end(true)
    assert.equal(first.photoRequests.length, 0)
    assert.deepEqual(dimensions(png), [390, 1553])
    const [expected] = await capture([0], 390, 1553)
    assert.ok(await page.evaluate(async list => {
      const pixels = await Promise.all(list.map(async base64 => {
        const img = new Image()
        img.src = "data:image/png;base64," + base64
        await img.decode()
        const c = document.createElement("canvas")
        c.width = img.width
        c.height = img.height
        const ctx = c.getContext("2d")
        ctx.drawImage(img, 0, 0)
        return ctx.getImageData(0, 0, c.width, c.height).data
      }))
      return pixels[0].every((v, i) => pixels[1][i] === v)
    }, [png, expected]), "고정 메뉴와 본문 전체의 픽셀")

    const library = await open(images)
    await merge()
    assert.deepEqual(await page.locator("#outputs button").allTextContents(), ["사진에 저장", "PNG 내보내기"])
    await preview(id + "-save", library.markup)
    for (const [width, height] of [[320, 532], [740, 320], [768, 1024]]) {
      await page.setViewportSize({ width, height })
      assert.ok(await page.locator("#outputs button").evaluateAll(buttons => buttons.every(button =>
        button.scrollWidth <= button.clientWidth && button.getBoundingClientRect().bottom <= innerHeight + 1)))
    }
    await page.setViewportSize(viewport)
    await page.locator("#photo").evaluate(button => {
      button.click()
      button.click()
      document.getElementById("save").click()
    })
    await page.getByText("사진 앱에 저장을 요청했습니다", { exact: true }).waitFor()
    assert.equal(library.photoRequests.length, 1)
    assert.ok(library.photoRequests[0] === png, "사진 앱과 파일 앱에 같은 병합 결과를 전달한다")
    await library.end(false)

    const failed = await open(images, true)
    await merge()
    await pick("사진에 저장")
    await page.locator("#photoError").waitFor()
    assert.equal(failed.photoRequests.length, 1)
    assert.equal(await size(), "390×1553px")
    assert.ok((await failed.end(true)) === png)
    assert.equal(failed.calls.length, 1)

    const manual = await open([images[0], images[0], images[2]])
    await merge()
    assert.equal(await size(), "390×2232px")
    assert.equal(await page.locator("#save").isVisible(), false)
    assert.equal(await page.locator("#photo").isVisible(), false)
    assert.deepEqual(await page.locator("nav button").allTextContents(), ["미리보기", "1·2 세부 조정", "2·3 세부 조정"])
    assert.equal(await page.locator("#apply").isDisabled(), true)
    await pick("앞 장 아래 1픽셀 더 자르기")
    assert.equal(await size(), "390×2231px")
    await pick("조정 취소")
    assert.equal(await size(), "390×2232px")
    await pick("앞 장 아래 1픽셀 더 자르기")
    await page.locator("#top").fill("39")
    assert.equal(await size(), "390×2192px")
    assert.equal(await page.locator("#controls p").count(), 0)
    await preview(id + "-adjust", manual.markup)
    await pick("미리보기")
    assert.equal(await page.locator("#outputs").isVisible(), false)
    await pick("경계 1곳 확인하기")
    await pick("조정 완료")
    await page.evaluate(() => { window.CompressionStream = undefined })
    assert.deepEqual(dimensions(await manual.end(true)), [390, 2192])

    const cancel = await open([images[0], images[1]])
    await merge()
    await pick("순서 변경")
    await pick("1번 아래로")
    await merge()
    assert.equal(cancel.calls.length, 2)
    assert.equal(cancel.calls[1].action.kind, "retry")
    await cancel.end(false)

    const long = await open(await capture(Array.from({ length: 10 }, (_, i) => i * 1920), 1170, 2532))
    await merge()
    assert.equal(await size(), "1170×19812px")
    const result = Buffer.from(await long.end(true), "base64")
    const chunks = []
    for (let p = 8; p < result.length; ) {
      const n = result.readUInt32BE(p)
      if (result.toString("ascii", p + 4, p + 8) === "IDAT") chunks.push(result.subarray(p + 8, p + 8 + n))
      p += 12 + n
    }
    assert.equal(unzlibSync(Buffer.concat(chunks)).length, (1170 * 4 + 1) * 19812)
  } finally {
    await page.setViewportSize(viewport)
  }
}

module.exports.samples = samples
