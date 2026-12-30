import { afterEach, test } from "node:test"
import assert from "node:assert/strict"
import { runInNewContext } from "node:vm"
import { exportPNG, openImagePage, pickPhoto, savePhoto, transferImage } from "../src/sdk/ui/image-page.ts"
import { imageReceiver, visibleImagePage } from "../src/sdk/ui/image-script.ts"

afterEach(() => {
  for (const k of ["WebView", "UUID", "DocumentPicker", "Photos", "Image", "Data"]) Reflect.deleteProperty(globalThis, k)
})

test("사진 저장은 PNG를 Image로 변환해 한 번 전달하고 변환·권한 오류를 숨기지 않는다", async () => {
  const png = "iVBORw0KGgo="
  const image = {}
  const requests: unknown[] = []
  Object.assign(globalThis, {
    Data: { fromBase64String: (s: string) => s },
    Image: { fromData: (s: string) => s === png ? image : null },
    Photos: {
      save(value: unknown) {
        requests.push(value)
        if (requests.length > 1) throw Error("denied")
      },
    },
  })
  await assert.rejects(savePhoto("invalid"), /PNG 형식 오류/)
  await assert.rejects(savePhoto(png + "invalid"), /사진 변환 실패/)
  assert.equal(requests.length, 0)
  await savePhoto(png)
  assert.deepEqual(requests, [image])
  await assert.rejects(savePhoto(png), /denied/)
  assert.equal(requests.length, 2)
})

test("사진 보관함에서 고른 사진만 PNG로 변환하고 파일 앱은 내보낼 때만 연다", async () => {
  const photo = {}
  const photos = [photo, null]
  const converted: unknown[] = []
  const writes: string[] = []
  Object.assign(globalThis, {
    Photos: { async fromLibrary() { return photos.shift() } },
    DocumentPicker: {
      async exportData(data: unknown, name: string) {
        assert.equal(data, "iVBORw0KGgo=")
        writes.push(name)
        return []
      },
    },
    Data: {
      fromPNG(image: unknown) {
        converted.push(image)
        return { toBase64String: () => "iVBORw0KGgo=" }
      },
      fromBase64String: (s: string) => s,
    },
  })
  assert.equal(await pickPhoto(), "iVBORw0KGgo=")
  assert.equal(await pickPhoto(), null)
  assert.deepEqual(converted, [photo])
  assert.equal(writes.length, 0)
  await assert.rejects(exportPNG("invalid", "bad.png"))
  assert.equal(await exportPNG("iVBORw0KGgo=", "out.png"), false)
  assert.deepEqual(writes, ["out.png"])
})

test("첫 화면에서 X로 닫으면 사용자 응답이나 닫힌 WebView를 기다리지 않는다", async () => {
  const calls: string[] = []
  let visible = false, closed = false
  let dismiss!: () => void
  Object.assign(globalThis, {
    UUID: { string: () => "ID" },
    WebView: class {
      async loadHTML() {}
      async evaluateJavaScript(code: string) {
        if (!visible) return true
        calls.push((closed ? "닫은 뒤 " : "표시 중 ") + code)
        return new Promise(() => {})
      }
      present(fullscreen: boolean) {
        assert.equal(fullscreen, false, "기본 이미지 창의 표시 방식을 유지한다")
        visible = true
        return new Promise<void>((resolve) => {
          dismiss = () => { closed = true; resolve() }
        })
      }
    },
  })
  const page = await openImagePage({ body: "", style: "", script: "return {}" })
  const answer = page.next()
  await assert.rejects(page.next(), /이미 화면 응답/)
  dismiss()
  assert.equal(await answer, null)
  const finished = await Promise.race([
    page.close().then(() => true),
    new Promise(resolve => setTimeout(() => resolve(false), 50)),
  ])
  assert.deepEqual(calls, [])
  assert.equal(finished, true)
})

test("사진 전송은 마지막 조각에서 한 번만 디코딩하고 닫기와 중간 실패 시 중단한다", async () => {
  const received: string[] = []
  const receive = runInNewContext(imageReceiver + "\nreceiveImage(data=>{received.push(data);return true})", {
    window: { addEventListener() {} }, received,
  })
  const part = "x".repeat(512 * 1024)
  for (const data of [part, part + "끝", part + part]) {
    const lengths: number[] = []
    assert.equal(await transferImage(data, async (chunk, last) => {
      lengths.push(chunk.length)
      assert.equal(received.length, 0)
      return receive(chunk, last)
    }), true)
    assert.deepEqual(received.splice(0), [data])
    assert.equal(lengths.length, Math.ceil(data.length / part.length))
    assert.equal(lengths[0], part.length)
  }
  let count = 0
  assert.equal(await transferImage(part + part, async () => { count++; return null }), null)
  assert.equal(count, 1)
  await assert.rejects(transferImage(part + part, async () => "오류"), /사진 전달 실패/)
  assert.equal(await transferImage(part, async () => "다른 크기"), "다른 크기")
  await assert.rejects(transferImage("", async () => true), /빈 사진/)
})

test("사진 요청은 숨은 동안 대기하고 프레임과 타이머가 겹치거나 도중에 닫혀도 한 번 이하로 보낸다", () => {
  for (const close of [true, false]) {
    const listeners = new Map<string, () => void>()
    const page = {
      hidden: true,
      addEventListener(name: string, fn: () => void) { listeners.set(name, fn) },
      removeEventListener(name: string) { listeners.delete(name) },
    }
    let calls = 0
    const frames: (() => void)[] = [], timers: (() => void)[] = []
    runInNewContext(visibleImagePage + "\nwhenVisible({isConnected:true},ready)", {
      window: page, document: page, ready() { calls++ },
      requestAnimationFrame: (fn: () => void) => frames.push(fn),
      setTimeout: (fn: () => void) => timers.push(fn),
      cancelAnimationFrame() {}, clearTimeout() {},
    })
    assert.equal(frames.length + timers.length, 0)
    page.hidden = false
    listeners.get("visibilitychange")!()
    frames.shift()!()
    if (close) listeners.get("pagehide")!()
    timers.shift()!()
    frames.shift()!()
    assert.equal(calls, close ? 0 : 1)
    assert.equal(listeners.size, 0)
  }
})

test("로컬 이미지 화면은 외부 탐색을 차단하고 빠른 제출과 닫기를 한 번씩 처리한다", async () => {
  let dismiss!: () => void, hide!: () => void
  let visible = false, disposed = false
  let request!: (url: string) => boolean
  const urls: string[] = []
  const sandbox = {
    replies: [] as [string, boolean][],
    document: {
      currentScript: { remove() {} },
      body: { append() {}, replaceChildren() { disposed = true } },
      createElement(tag: string) {
        assert.equal(tag, "a")
        return {
          href: "", remove() {},
          click() {
            urls.push(this.href)
            assert.equal(request(this.href), false)
          },
        }
      },
    },
    window: { addEventListener(name: string, fn: () => void) { if (name === "pagehide") hide = fn } },
  }
  Object.assign(globalThis, {
    UUID: { string: () => "ID" + urls.length },
    WebView: class {
      shouldAllowRequest!: (request: { url: string }) => boolean
      async loadHTML(source: string) {
        assert.match(source, /default-src 'none'/)
        request = url => this.shouldAllowRequest({ url })
        assert.equal(request("https://example.com"), false)
        runInNewContext(source.split("<script>")[1].split("</script>")[0], sandbox)
      }
      evaluateJavaScript(code: string, callback: boolean) {
        assert.equal(disposed, false)
        if (visible) assert.equal(callback, false)
        if (!callback) return Promise.resolve(runInNewContext(code, sandbox))
        return new Promise((resolve) => {
          Object.assign(sandbox, { completion: resolve })
          runInNewContext(code, sandbox)
        })
      }
      present(fullscreen: boolean) {
        assert.equal(fullscreen, true, "전체 화면을 요청한 편집기에만 적용한다")
        visible = true
        return new Promise<void>((resolve) => { dismiss = () => { hide(); resolve() } })
      }
    },
  })
  const page = await openImagePage({ body: "", style: "", script: "return {push(v){send(v);return true}}", fullscreen: true })
  assert.equal(await page.call("push", "</script>"), true)
  assert.equal(await page.next(), "</script>")
  assert.equal(request(urls[0]), false)
  const answer = page.next()
  assert.equal(await page.call("push", 2), true)
  assert.equal(await answer, 2)
  assert.deepEqual(urls, ["cutz-action://local/id0/0", "cutz-action://local/id1/0"])
  const pending = page.next()
  runInNewContext('for(const v of ["first","second"]) send(v).then(ok=>replies.push([v,ok]))', sandbox)
  assert.equal(await pending, "first")
  assert.equal(urls.length, 3, "읽기 전 중복 링크 차단")
  assert.deepEqual(Object.fromEntries(sandbox.replies), { first: true, second: false })
  runInNewContext('send("closing").then(ok=>replies.push(["closing",ok]))', sandbox)
  dismiss()
  assert.equal(await page.next(), null)
  assert.equal(Object.fromEntries(sandbox.replies).closing, false)
  assert.equal(await page.call("push", 3), null)
  await page.close()
  assert.ok(disposed)
})

test("공유를 켠 로컬 화면은 첫 기준 주소만 한 번 허용하고 외부 요청은 계속 차단한다", async () => {
  let index = 0
  const bases = new Set<string>()
  Object.assign(globalThis, {
    UUID: { string: () => "Session-" + ++index },
    WebView: class {
      shouldAllowRequest!: (request: { url: string }) => boolean
      async loadHTML(source: string, base?: string) {
        assert.match(source, /default-src 'none'/)
        assert.equal(this.shouldAllowRequest({ url: "https://example.com/" }), false)
        if (base) {
          assert.match(base, /^https:\/\/session-\d+\.invalid\/$/)
          assert.equal(this.shouldAllowRequest({ url: base }), true)
          assert.equal(this.shouldAllowRequest({ url: base }), false)
          bases.add(base)
        }
      }
      async evaluateJavaScript() {
        for (const url of bases) assert.equal(this.shouldAllowRequest({ url }), false)
        return true
      }
    },
  })
  for (const shareFiles of [false, true, true]) {
    const page = await openImagePage({ body: "", style: "", script: "return {}", shareFiles })
    await page.close()
  }
  assert.equal(bases.size, 2)
})
