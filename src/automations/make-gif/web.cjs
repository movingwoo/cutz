const { runInNewContext } = require("node:vm")
const { version } = require("./manifest.json")

// 중앙은 순서 확인용 단색, 위쪽은 LZW 사전이 여러 번 가득 차는 패턴이다.
function samples({ colors, width, height, texture, type }) {
  const c = document.createElement("canvas")
  c.width = width
  c.height = height
  const ctx = c.getContext("2d")
  return colors.map((color, i) => {
    ctx.fillStyle = "rgb(" + color.join(",") + ")"
    ctx.fillRect(0, 0, width, height)
    if (texture) {
      const noise = ctx.createImageData(width, 32)
      let x = 31 + i
      for (let p = 0; p < noise.data.length; p += 4) {
        x = (Math.imul(x, 1664525) + 1013904223) >>> 0
        noise.data.set([x & 255, x >> 8 & 255, x >> 16 & 255, 255], p)
      }
      ctx.putImageData(noise, 0, 0)
    }
    return c.toDataURL(type).split(",")[1]
  })
}

module.exports = async ({ page, run, load, pick, assert, preview }) => {
  const id = "make-gif", viewport = page.viewportSize()
  const code = await run('return installedFiles("make-gif").find(([path])=>path.endsWith("/index.js"))[1].toRawString()')
  const colors = Array.from({ length: 60 }, (_, i) => [20 + 50 * (i % 5), 30 + 60 * (Math.floor(i / 5) % 4), 40 + 80 * Math.floor(i / 20)])
  const photos = async (palette, width, height, texture = false, type = "image/png") =>
    (await page.evaluate(samples, { colors: palette, width, height, texture, type })).map((data, i) => ({
      name: i + (type === "image/png" ? ".png" : ".jpg"), mimeType: type, buffer: Buffer.from(data, "base64"),
    }))
  const three = [
    ...await photos([colors[0]], 960, 720),
    ...await photos([colors[1]], 360, 480),
    ...await photos([colors[2]], 320, 320),
  ]
  const pixels = () => page.locator("#stage canvas").evaluate(canvas => {
    const ctx = canvas.getContext("2d")
    const at = (x, y) => [...ctx.getImageData(x, y, 1, 1).data]
    return [canvas.width, canvas.height, at(canvas.width >> 1, canvas.height >> 1), at(0, 0)]
  })
  const waitForPreview = () => page.waitForFunction(() => !document.querySelector("#edit").hidden, null, {
    polling: 25, timeout: 30000,
  })
  let active, serial = 0, first = true
  await page.exposeFunction("gifRequest", url => active.shouldAllowRequest({ url }))

  async function open(native = [], outcome = "shared") {
    let dismiss, ready, presenting = false, closed = false, markup
    const wait = () => new Promise(resolve => { ready = resolve })
    let shown = wait()
    const calls = [], reads = [], duringPresentation = [], module = {}
    let chooser, shares = 0, picks = 0
    const opened = () => { picks++ }
    page.on("filechooser", opened)
    runInNewContext(code, {
      module,
      UUID: { string: () => "gif-" + ++serial },
      Data: {
        fromPNG: data => ({ toBase64String: () => data.toString("base64") }),
      },
      Image: {
        fromFile(i) {
          reads.push(i)
          const data = native[i].buffer
          return { data, size: { width: data.readUInt32BE(16), height: data.readUInt32BE(20) } }
        },
      },
      Size: class { constructor(w, h) { assert.ok(w <= 480 && h <= 480) } },
      Rect: class {},
      DrawContext: class {
        drawImageInRect(image) { this.data = image.data }
        getImage() { return this.data }
      },
      DocumentPicker: {
        async open(types) {
          assert.ok(closed)
          assert.equal(types.join(), "public.image")
          return native.map((_, i) => String(i))
        },
      },
      WebView: class {
        async loadHTML(html, base) {
          assert.match(base, /^https:\/\/gif-\d+\.invalid\/$/)
          assert.ok(this.shouldAllowRequest({ url: base }))
          assert.ok(!this.shouldAllowRequest({ url: base }))
          markup = html
          active = this
          const setup = 'Object.defineProperty(document,"hidden",{configurable:true,value:true});'
          await load(html.replace("<script>", "<script>" + setup + (native.length ? "window.requestAnimationFrame=()=>1;" : "")))
          await page.evaluate(outcome => {
            document.addEventListener("click", e => {
              if (e.target.tagName === "A") window.gifRequest(e.target.href)
            }, true)
            window.attempts = 0
            Object.defineProperty(navigator, "canShare", { value: ({ files }) =>
              outcome !== "unsupported" && files.length === 1 && files[0] instanceof File &&
              files[0].type === "image/gif" && /^Cutz-\d+\.gif$/.test(files[0].name) })
            Object.defineProperty(navigator, "share", { value: async ({ files }) => {
              window.attempts++
              if (outcome === "cancelled") throw new DOMException("cancelled", "AbortError")
              if (outcome === "manual" && window.attempts === 1) throw new DOMException("tap", "NotAllowedError")
              window.sharedGIF = files[0]
            } })
          }, outcome)
          closed = false
        }
        evaluateJavaScript(source, callback) {
          assert.ok(!closed && !callback)
          if (presenting) duringPresentation.push(source.slice(0, 32))
          if (source.startsWith('editor["share"]')) shares++
          if (source.startsWith("editor[")) return page.evaluate("(" + source + ") === true")
          return page.evaluate(source)
        }
        present() {
          presenting = true
          ready()
          return new Promise(resolve => { dismiss = resolve })
        }
      },
    })
    const spec = module.exports
    const task = spec.interactive({
      id, settings: {},
      async execute(input, action) {
        const valid = spec.validate(input)
        assert.ok(valid.ok)
        calls.push({ input, action: { ...action } })
        return { ok: true, id, version, data: await spec.run(valid.value, { id, settings: {} }) }
      },
    })
    async function reveal(files) {
      await Promise.race([shown, task.then(() => assert.fail("편집기 준비 실패"))])
      assert.equal(await page.locator("#start").isVisible(), !files)
      assert.equal(await page.locator("#status").isVisible(), files)
      if (files) assert.equal(await page.locator("#status h1").textContent(), "사진 불러오는 중")
      else {
        assert.ok(await page.locator("#start svg").isVisible(), "첫 화면 그림")
        assert.ok(await page.getByRole("heading", { name: "GIF 만들기", level: 1, exact: true }).isVisible())
        assert.deepEqual(await page.getByRole("button").allTextContents(), ["사진 선택", "파일 앱에서 선택"])
        assert.equal(await page.locator("#start p:visible").count(), 0, "선택 전에는 안내 문구를 표시하지 않는다")
      }
      assert.deepEqual(duringPresentation, [])
      assert.deepEqual(reads, [])
      presenting = false
      await page.evaluate(files => {
        if (files) document.querySelector("#stage").hidden = true
        delete document.hidden
        document.dispatchEvent(new Event("visibilitychange"))
        document.dispatchEvent(new Event("visibilitychange"))
      }, files)
    }
    async function close() {
      await page.evaluate(() => window.dispatchEvent(new Event("pagehide")))
      closed = true
      dismiss()
    }
    await reveal(false)
    if (first) {
      first = false
      await page.waitForTimeout(250)
      await preview("make-gif", markup)
    }
    assert.equal(picks, 0, "버튼을 누르기 전에 선택창을 열지 않는다")
    if (native.length) {
      await pick("파일 앱에서 선택")
      await page.getByText("이 화면을 닫아 주세요", { exact: true }).waitFor()
      shown = wait()
      await close()
      await reveal(true)
      await waitForPreview()
      assert.deepEqual(reads, native.map((_, i) => String(i)))
      await page.evaluate(() => {
        document.querySelector("#stage").hidden = false
        window.dispatchEvent(new Event("resize"))
      })
      assert.equal(picks, 0)
    } else {
      const pending = page.waitForEvent("filechooser")
      await pick("사진 선택")
      chooser = await pending
      assert.equal(picks, 1)
      assert.ok(chooser.isMultiple())
    }
    page.off("filechooser", opened)
    return {
      chooser,
      async end(input) {
        let data
        if (input) {
          assert.equal(await page.locator("#save").textContent(), "사진에 저장")
          await page.locator("#save").evaluate(button => { button.click(); button.click() })
          if (outcome === "manual") {
            await page.locator("#share").waitFor()
            assert.equal(await page.evaluate(() => window.attempts), 1)
            await pick("사진에 저장")
          }
          const title = outcome === "cancelled" ? "저장을 취소했습니다" :
            outcome === "unsupported" ? "GIF를 길게 누르세요" : "공유 시트를 닫았습니다"
          await page.waitForFunction(title => document.querySelector("#status h1").textContent === title, title,
            { polling: 25, timeout: 30000 })
          assert.equal(await page.evaluate(() => window.attempts), outcome === "manual" ? 2 : outcome === "unsupported" ? 0 : 1)
          if (outcome !== "cancelled") {
            const url = await page.evaluate(async () => {
              if (!window.sharedGIF) return document.querySelector("#result").src
              const reader = new FileReader()
              return new Promise(resolve => {
                reader.onload = () => resolve(reader.result)
                reader.readAsDataURL(window.sharedGIF)
              })
            })
            assert.match(url, /^data:image\/gif;base64,/)
            data = Buffer.from(url.split(",")[1], "base64")
          }
        }
        await close()
        assert.equal((await task).kind, input && ["shared", "manual"].includes(outcome) ? "done" : "cancelled")
        assert.equal(shares, Number(!!input))
        assert.deepEqual(calls, input ? [{ input, action: { kind: "submit", sequence: 1 } }] : [])
        return data
      },
    }
  }

  // 각 이미지 블록을 분리해 WebKit의 GIF 디코더로 픽셀을 읽는다.
  async function check(data, width, height, seconds, expected) {
    assert.equal(data.toString("ascii", 0, 6), "GIF89a")
    assert.equal(data.readUInt16LE(6), width)
    assert.equal(data.readUInt16LE(8), height)
    assert.equal(data.toString("ascii", 16, 27), "NETSCAPE2.0")
    assert.equal(data.readUInt16LE(29), 0)
    let offset = 32
    const frames = []
    for (let i = 0; i < expected.length; i++) {
      const start = offset
      assert.equal(data.readUInt16LE(offset + 4), Math.round(seconds * 100))
      offset += 8
      assert.equal(data[offset], 0x2c)
      offset += 10 + 768 + 1
      while (data[offset]) offset += data[offset] + 1
      offset++
      frames.push(Buffer.concat([data.subarray(0, 13), data.subarray(start, offset), Buffer.from([0x3b])]).toString("base64"))
    }
    assert.equal(offset, data.length - 1)
    assert.equal(data[offset], 0x3b)
    const samples = await page.evaluate(async frames => {
      const c = document.createElement("canvas")
      c.width = c.height = 1
      const ctx = c.getContext("2d")
      const result = []
      for (const frame of frames) {
        const img = new Image()
        img.src = "data:image/gif;base64," + frame
        await img.decode()
        ctx.drawImage(img, -(img.width >> 1), -(img.height >> 1))
        result.push([...ctx.getImageData(0, 0, 1, 1).data])
      }
      return result
    }, frames)
    for (const [i, pixel] of samples.entries()) {
      assert.equal(pixel[3], 255)
      assert.ok(expected[i].every((value, c) => Math.abs(value - pixel[c]) <= 3), i + "번 프레임 색 " + pixel)
    }
  }

  try {
    const picker = page.locator("#picker")
    const empty = await open()
    await empty.chooser.setFiles([])
    await page.locator("#choose").waitFor()
    await picker.setInputFiles(three.slice(0, 1))
    await page.getByText("사진을 2~60장 선택하세요.").waitFor()
    await picker.setInputFiles(Array(61).fill(three[0]))
    await page.getByText("사진을 2~60장 선택하세요.").waitFor()
    await picker.setInputFiles([three[0], { ...three[1], buffer: Buffer.from("invalid") }])
    await page.getByText(/2번째 사진을 읽지 못했습니다/).waitFor()
    await empty.end()

    await page.emulateMedia({ reducedMotion: "reduce" })
    const fallback = await open(three)
    assert.deepEqual(await pixels(), [480, 480, [...colors[0], 255], [255, 255, 255, 255]], "첫 터치 전의 사진과 여백")
    assert.equal(await page.locator("#play").getAttribute("aria-label"), "재생")
    await fallback.end()

    const manual = await open([], "manual")
    await manual.chooser.setFiles(three)
    await waitForPreview()
    assert.deepEqual(await pixels(), [480, 480, [...colors[0], 255], [255, 255, 255, 255]])
    await pick("역방향")
    assert.deepEqual((await pixels())[2], [...colors[2], 255])
    await pick("2번 사진")
    await pick("앞으로")
    assert.ok(await page.locator("#earlier").isDisabled())
    await pick("왕복")
    assert.deepEqual((await pixels())[2], [...colors[1], 255])
    await pick("0.1초 늘리기")
    assert.equal(await page.locator("output").textContent(), "0.3초")
    await page.locator("#delay").evaluate(input => {
      input.value = "5"
      input.dispatchEvent(new Event("input"))
    })
    assert.match(await page.locator("#summary").textContent(), /한 바퀴 2.0초/)
    await page.setViewportSize({ width: 320, height: 568 })
    assert.ok(await page.locator("#save").evaluate(b => b.getBoundingClientRect().bottom <= innerHeight))
    await page.setViewportSize({ width: 844, height: 390 })
    assert.deepEqual((await pixels())[2], [...colors[1], 255])
    await page.setViewportSize(viewport)
    const reordered = await manual.end({ count: 3, mode: "pingpong", seconds: 0.5 })
    await check(reordered, 480, 480, 0.5, [colors[1], colors[0], colors[2], colors[0]])

    // EXIF 방향 6인 가로 JPEG를 세로로 읽고 PNG와 섞는다.
    const [jpg] = await photos([colors[2]], 800, 400, false, "image/jpeg")
    const exif = Buffer.from("ffe1002245786966000049492a0008000000010012010300010000000600000000000000", "hex")
    jpg.buffer = Buffer.concat([jpg.buffer.subarray(0, 2), exif, jpg.buffer.subarray(2)])
    const two = await open()
    await two.chooser.setFiles([jpg, three[1]])
    await waitForPreview()
    assert.deepEqual((await pixels()).slice(0, 2), [360, 480])
    await pick("역방향")
    await check(await two.end({ count: 2, mode: "reverse", seconds: 0.2 }), 360, 480, 0.2, [colors[1], colors[2]])

    for (const outcome of ["cancelled", "unsupported"]) {
      const editor = await open([], outcome)
      await editor.chooser.setFiles(three)
      await waitForPreview()
      const result = await editor.end({ count: 3, mode: "forward", seconds: 0.2 })
      if (outcome === "unsupported") await check(result, 480, 480, 0.2, colors.slice(0, 3))
    }
    await page.emulateMedia({ reducedMotion: "no-preference" })
    const full = await open()
    await full.chooser.setFiles(await photos(colors, 480, 480, true))
    await waitForPreview()
    assert.equal(await page.locator("#strip button").count(), 60)
    const current = await page.locator("#count").textContent()
    await page.waitForFunction(previous => document.querySelector("#count").textContent !== previous, current)
    await pick("왕복")
    await pick("0.1초 줄이기")
    assert.equal(await page.locator("output").textContent(), "0.1초")
    assert.match(await page.locator("#summary").textContent(), /한 바퀴 11.8초/)
    const data = await full.end({ count: 60, mode: "pingpong", seconds: 0.1 })
    assert.ok(data.length > 384 * 1024)
    await check(data, 480, 480, 0.1, colors.concat(colors.slice(1, -1).reverse()))
  } finally {
    await page.setViewportSize(viewport)
    await page.emulateMedia({ reducedMotion: "no-preference" })
  }
}
