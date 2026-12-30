const { runInNewContext } = require("node:vm")
const { version } = require("./manifest.json")

function pattern() {
  const canvas = document.createElement("canvas")
  canvas.width = 366
  canvas.height = 247
  const ctx = canvas.getContext("2d")
  const pixels = ctx.createImageData(canvas.width, canvas.height)
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      pixels.data.set([x % 251, y, (x + y) % 233, 255], (y * canvas.width + x) * 4)
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas.toDataURL().split(",")[1]
}

// 내보낸 사진을 다시 읽어 겹친 사각형, 가장자리의 불완전한 칸, 선택 밖을 원본과 대조한다.
async function checkPixels({ raw, png, regions, blockSize }) {
  async function decode(data) {
    const img = new Image()
    img.src = "data:image/png;base64," + data
    await img.decode()
    const canvas = document.createElement("canvas")
    canvas.width = img.width
    canvas.height = img.height
    const ctx = canvas.getContext("2d")
    ctx.drawImage(img, 0, 0)
    return ctx.getImageData(0, 0, img.width, img.height)
  }
  const { width, height, data } = await decode(raw)
  const saved = await decode(png)
  if (saved.width !== width || saved.height !== height) return "원본 크기 불일치"
  // 편집기가 그리는 경로와 독립적으로 선분과 픽셀 중심 사이의 거리를 구한다.
  const strokes = regions.filter(r => r.points)
  const rectangles = regions.filter(r => !r.points)
  function distance(x, y, { points, radius }) {
    let d = Infinity
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[i + 1] || a
      const dx = b.x - a.x, dy = b.y - a.y
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
      d = Math.min(d, Math.hypot(x - a.x - dx * t, y - a.y - dy * t))
    }
    return d - radius
  }
  const cells = new Map()
  function average(x, y) {
    const left = x - x % blockSize, top = y - y % blockSize, key = top * width + left
    if (cells.has(key)) return cells.get(key)
    const sum = [0, 0, 0, 0]
    let count = 0
    for (let row = top; row < Math.min(height, top + blockSize); row++) {
      for (let col = left; col < Math.min(width, left + blockSize); col++) {
        for (let k = 0; k < 4; k++) sum[k] += data[(row * width + col) * 4 + k]
        count++
      }
    }
    const value = Uint8ClampedArray.from(sum, n => n / count)
    cells.set(key, value)
    return value
  }
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const rectangle = rectangles.some(r => x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height)
      const d = Math.min(...strokes.map(s => distance(x + 0.5, y + 0.5, s)))
      const i = (y * width + x) * 4
      if (saved.data[i + 3] !== 255) return { x, y, alpha: saved.data[i + 3] }
      // 곡선과 픽셀이 일부만 겹치는 경계에서는 원본과 모자이크 색이 섞인다.
      if (!rectangle && Math.abs(d) < 1) continue
      const inside = rectangle || d < 0
      const wanted = inside ? average(x, y) : data.subarray(i, i + 4)
      for (let k = 0; k < 4; k++) {
        if (saved.data[i + k] !== wanted[k]) return { x, y, k, inside, wanted: wanted[k], got: saved.data[i + k] }
      }
    }
  }
  return true
}

module.exports = async ({ page, run, load, assert, pick }) => {
  const id = "photo-mosaic"
  const code = await run('return installedFiles("photo-mosaic").find(([path])=>path.endsWith("/index.js"))[1].toRawString()')
  const raw = await page.evaluate(pattern)
  const large = await page.evaluate(() => {
    const canvas = document.createElement("canvas")
    canvas.width = 4032
    canvas.height = 3024
    canvas.getContext("2d").fillRect(0, 0, canvas.width, canvas.height)
    return canvas.toDataURL().split(",")[1]
  })
  const blocks = page.getByRole("slider", { name: "모자이크 크기" })
  const viewport = page.viewportSize()
  let active, serial = 0
  await page.exposeFunction("mosaicRequest", url => active.shouldAllowRequest({ url }))

  async function open(photo = raw, stalled = false) {
    let dismiss, ready, presenting = false
    const duringPresentation = []
    const writes = [], calls = [], module = {}
    const shown = new Promise(resolve => { ready = resolve })
    const closed = new Promise(resolve => { dismiss = resolve })
    runInNewContext(code, {
      module,
      UUID: { string: () => "mosaic-" + ++serial },
      Data: { fromPNG: photo => ({ toBase64String: () => photo }), fromBase64String: data => data },
      Image: { fromData: data => data },
      Photos: {
        async fromLibrary() { return photo },
        save(png) { writes.push(png) },
      },
      WebView: class {
        async loadHTML(html) {
          assert.ok(!html.includes(photo))
          active = this
          // 표시 전의 WKWebView에서는 다음 프레임 알림이 오지 않을 수 있다.
          const setup = 'Object.defineProperty(document,"hidden",{configurable:true,value:true});'
          await load(html.replace("<script>", "<script>" + setup + (stalled ? "window.requestAnimationFrame=()=>1;" : "")))
          await page.evaluate(() => document.addEventListener("click", e => {
            if (e.target.tagName === "A") window.mosaicRequest(e.target.href)
          }, true))
        }
        evaluateJavaScript(source, callback) {
          // Playwright는 Promise를 자동으로 기다리지만 네이티브 화면은 이 반환값을 거부한다.
          assert.equal(callback, false, "사진을 넘길 때 비동기 콜백을 기다리지 않는다")
          if (presenting) duringPresentation.push(source.slice(0, 20))
          if (source.includes('editor["load"]')) {
            return page.evaluate("((result)=>typeof result==='boolean' && result)(" + source + ")")
          }
          return page.evaluate(source)
        }
        present(fullscreen) { presenting = true; ready(fullscreen); return closed }
      },
    })
    const spec = module.exports
    const task = spec.interactive({
      id, settings: {},
      async execute(input, action) {
        const valid = spec.validate(input)
        assert.ok(valid.ok)
        calls.push({ input, action })
        const data = await spec.run(valid.value, { id, settings: {} })
        return { ok: true, id, version, data }
      },
    })
    const fullscreen = await Promise.race([shown, task.then(() => assert.fail("편집 화면 열기 실패"))])
    assert.equal(fullscreen, true, "사진을 아래로 그릴 때 시트가 따라오지 않도록 전체 화면을 요청한다")
    assert.equal(await page.locator("section h2").textContent(), "편집 화면 여는 중")
    assert.deepEqual(duringPresentation, [], "표시 도중에는 WebView에 JS를 보내지 않는다")
    presenting = false
    await page.evaluate(stalled => {
      if (stalled) document.querySelector("#stage").hidden = true
      delete document.hidden
      document.dispatchEvent(new Event("visibilitychange"))
    }, stalled)
    if (photo === raw) {
      await page.waitForFunction(() => document.querySelector("#size").textContent === "366 × 247 px", null, { polling: 25 })
      if (stalled) {
        assert.ok(await page.locator("section").isVisible())
        await page.evaluate(() => {
          document.querySelector("#stage").hidden = false
          window.dispatchEvent(new Event("resize"))
        })
      }
      assert.ok(await page.locator("section").isHidden())
      const pixel = await page.evaluate(() => {
        const canvas = document.querySelector("canvas")
        return [...canvas.getContext("2d").getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data]
      })
      assert.deepEqual(pixel, [183, 123, 73, 255], "첫 화면의 사진 중앙 픽셀")
    } else if (photo === large) {
      await page.getByText("4032 × 3024 px").waitFor()
    } else {
      await page.getByText("사진을 읽지 못했습니다. 다른 사진을 선택하세요.").waitFor()
    }
    assert.ok(await page.locator("#save").isDisabled())
    assert.equal(await page.locator("#brush").getAttribute("aria-pressed"), "true")
    assert.equal(await blocks.inputValue(), photo === large ? "76" : "24")
    return async (regions, blockSize) => {
      if (regions) {
        await page.locator("#save").evaluate(button => { button.click(); button.click() })
        await page.getByText("사진 앱에 저장을 요청했습니다").waitFor()
        assert.equal(writes.length, 1)
        assert.equal(calls.length, 1)
        assert.deepEqual(calls[0].input, { width: 366, height: 247, regions, blockSize })
        assert.deepEqual(JSON.parse(JSON.stringify(calls[0].action)), { kind: "submit", sequence: 1 })
        assert.equal(await page.evaluate(checkPixels, { raw, png: writes[0], regions, blockSize }), true)
      } else {
        assert.equal(writes.length + calls.length, 0)
      }
      await page.evaluate(() => window.dispatchEvent(new Event("pagehide")))
      dismiss()
      assert.equal((await task).kind, regions ? "done" : "cancelled")
      assert.equal(await page.locator("body").textContent(), "")
    }
  }

  const stage = page.locator("#stage")
  async function adjust(...steps) {
    await blocks.evaluate((input, values) => {
      for (const value of values) {
        input.valueAsNumber = value
        input.dispatchEvent(new Event("input"))
      }
      input.dispatchEvent(new Event("change"))
    }, steps)
    assert.equal(await page.locator("#strength output").textContent(), steps.at(-1) + "px")
  }
  async function stroke(points, cancel = false) {
    await stage.evaluate((node, { points, cancel }) => {
      const box = node.getBoundingClientRect()
      function fire(type, p) {
        node.dispatchEvent(new PointerEvent("pointer" + type, {
          pointerType: "touch", pointerId: 8,
          clientX: box.x + (box.width - 366) / 2 + p.x,
          clientY: box.y + (box.height - 247) / 2 + p.y,
        }))
      }
      fire("down", points[0])
      for (const p of points.slice(1)) fire("move", p)
      fire(cancel ? "cancel" : "up", points.at(-1))
    }, { points, cancel })
  }
  async function drag(x, y, toX, toY) {
    const box = await stage.boundingBox()
    const left = box.x + (box.width - 366) / 2, top = box.y + (box.height - 247) / 2
    await page.mouse.move(left + x, top + y)
    await page.mouse.down()
    await page.mouse.move(left + toX, top + toY, { steps: 4 })
    await page.mouse.up()
  }
  try {
    const stalledFrame = await open(raw, true)
    await stroke([{ x: 183, y: 123 }])
    await page.waitForFunction(() => {
      const canvas = document.querySelector("canvas")
      const p = canvas.getContext("2d").getImageData(canvas.width >> 1, canvas.height >> 1, 1, 1).data
      return p[0] === 180 && p[1] === 132 && p[3] === 255
    }, null, { polling: 25 })
    await stalledFrame()
    const unreadable = await open("AAABBBCCC123")
    await unreadable()
    const closeLarge = await open(large)
    await closeLarge()
    const brushSave = await open()
    const points = [{ x: 28, y: 24 }, { x: 148, y: 143 }, { x: 286, y: 25 }]
    const dot = [{ x: 3, y: 244 }]
    await stroke(points, true)
    assert.ok(await page.locator("#save").isDisabled())
    await stage.evaluate(node => {
      const { x, y } = node.getBoundingClientRect()
      const touch = (type, id, dx) => node.dispatchEvent(new PointerEvent("pointer" + type, {
        pointerType: "touch", pointerId: id, clientX: x + dx, clientY: y + 220,
      }))
      touch("down", 1, 100)
      touch("down", 2, 200)
      touch("move", 2, 300)
      touch("up", 2, 300)
      touch("up", 1, 100)
    })
    assert.equal(await page.locator("#fit").textContent(), "200%")
    assert.ok(await page.locator("#save").isDisabled())
    assert.ok(await page.locator("#undo").isDisabled())
    await pick("화면에 맞추기")
    await stroke(points)
    await pick("실행 취소")
    assert.ok(await page.locator("#save").isDisabled())
    await stroke(points)
    await page.locator("#width input").evaluate(input => {
      input.value = "16"
      input.dispatchEvent(new Event("input"))
      input.dispatchEvent(new Event("change"))
    })
    await stroke(dot)
    await pick("사각형")
    await drag(110, 110, 176, 161)
    await pick("브러시")
    await brushSave([
      { points, radius: 18 }, { points: dot, radius: 8 },
      { x: 110, y: 110, width: 66, height: 51 },
    ], 24)

    const close = await open()
    await pick("사각형")
    assert.equal(await stage.evaluate(node => {
      const move = new Event("touchmove", { bubbles: true, cancelable: true })
      node.dispatchEvent(move)
      return move.defaultPrevented && getComputedStyle(node).touchAction === "none" &&
        getComputedStyle(document.documentElement).overflow === "hidden"
    }), true, "사진에서 시작한 아래쪽 드래그의 기본 스크롤을 막는다")
    assert.equal(await blocks.evaluate(node =>
      node.dispatchEvent(new Event("touchmove", { bubbles: true, cancelable: true }))), true)
    await drag(10, 15, 10, 90)
    assert.ok(await page.locator("#save").isDisabled())
    await stroke([{ x: 30, y: 20 }, { x: 80, y: 130 }, { x: 130, y: 220 }])
    await blocks.evaluate(input => {
      input.valueAsNumber = 117
      input.dispatchEvent(new Event("input"))
    })
    assert.equal(await page.locator("#strength output").textContent(), "117px")
    // 손을 떼기 전에 같은 칸의 두 점이 같은 색으로 가려지고 바깥 픽셀도 유지된다.
    await page.waitForFunction(() => {
      const c = document.querySelector("canvas"), ctx = c.getContext("2d")
      const at = (x, y) => [...ctx.getImageData(x + (c.width - 366) / 2, y + (c.height - 247) / 2, 1, 1).data]
      return at(40, 32).join() === at(105, 108).join() && at(40, 32)[3] === 255 && at(140, 30).join() === "140,30,170,255"
    })
    await adjust(150, 193, 211)
    await pick("실행 취소")
    assert.equal(await blocks.inputValue(), "24", "슬라이더를 한 번 움직인 기록만 되돌린다")
    assert.ok(await page.locator("#save").isEnabled())
    await pick("실행 취소")
    assert.ok(await page.locator("#save").isDisabled())
    await close()

    for (const blockSize of [8, 12, 24, 37, 48, 117, 193, 256]) {
      const save = await open()
      await pick("사각형")
      await stroke([{ x: 30, y: 40 }, { x: 130, y: 100 }])
      await drag(80, 70, 85, 73)
      // 조절점의 중심을 비껴 눌러도 손가락이 움직인 만큼만 크기가 바뀐다.
      await drag(132, 100, 132, 100)
      await drag(132, 100, 168, 131)
      await pick("영역 삭제")
      assert.ok(await page.locator("#save").isDisabled())
      await pick("실행 취소")
      await drag(250, 207, 110, 86)
      await drag(310, 222, 373, 253)
      await adjust(blockSize)

      // 두 번째 손가락이 닿으면 그리기를 취소하고 확대·이동으로 전환한다.
      await stage.evaluate(node => {
        const { x, y } = node.getBoundingClientRect()
        function touch(type, pointerId, dx, dy) {
          node.dispatchEvent(new PointerEvent("pointer" + type, {
            pointerType: "touch", pointerId, clientX: x + dx, clientY: y + dy,
          }))
        }
        touch("down", 1, 40, 350)
        touch("move", 1, 80, 367)
        touch("down", 2, 180, 367)
        touch("move", 2, 280, 367)
        touch("up", 1, 80, 367)
        touch("up", 2, 280, 367)
      })
      assert.equal(await page.locator("#fit").textContent(), "200%")
      assert.equal(await page.locator("#hint").textContent(), "영역 3개")
      await page.setViewportSize({ width: 844, height: 390 })
      await page.waitForFunction(() => document.querySelector("canvas").width === 844)
      await pick("화면에 맞추기")
      await save([
        { x: 35, y: 43, width: 136, height: 91 },
        { x: 110, y: 86, width: 140, height: 121 },
        { x: 310, y: 222, width: 56, height: 25 },
      ], blockSize)
      await page.setViewportSize(viewport)
    }
  } finally {
    await page.setViewportSize(viewport)
  }
}
