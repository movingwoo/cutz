import { afterEach, test } from "node:test"
import assert from "node:assert/strict"
import { presentLocalPage } from "../src/sdk/ui/page.ts"

afterEach(() => {
  for (const key of ["WebView", "UUID", "Timer"]) Reflect.deleteProperty(globalThis, key)
})

const page = {
  body: "<main></main>",
  style: "main{color:red}",
  script: 'document.querySelector("main").textContent=data.title',
  data: { title: "</script><script>bad()</script>" },
}

test("로컬 화면은 외부 이동을 막고 완료 신호를 받은 뒤에도 닫을 때까지 기다린다", async () => {
  let dismiss!: () => void
  let shown!: () => void
  const visible = new Promise<void>((resolve) => {
    shown = resolve
  })
  const closed = new Promise<void>((resolve) => {
    dismiss = resolve
  })
  let source = ""
  let allow!: (r: { url: string }) => boolean
  let timeoutCleared = false
  Object.assign(globalThis, {
    UUID: { string: () => "ABC" },
    Timer: {
      schedule: () => ({
        invalidate() {
          timeoutCleared = true
        },
      }),
    },
    WebView: class {
      shouldAllowRequest!: typeof allow
      loadHTML(html: string) {
        source = html
        allow = this.shouldAllowRequest
      }
      evaluateJavaScript() {
        return true
      }
      present() {
        shown()
        return closed
      }
    },
  })
  let returned = false
  const result = presentLocalPage(page).then((value) => {
    returned = true
    return value
  })
  await Promise.race([visible, result])
  assert.ok(timeoutCleared)
  assert.match(source, /default-src 'none'/)
  assert.ok(!source.includes(page.data.title))
  assert.ok(allow({ url: "about:blank" }))
  for (const url of ["https://example.org", "scriptable:///run/test", "cutz-action://local/abc/0"])
    assert.equal(allow({ url }), false)
  await Promise.resolve()
  assert.equal(returned, false)
  dismiss()
  assert.equal(await result, "completed")
})

test("화면 닫기, 초기화 실패, 로딩 시간 초과를 구분하고 늦은 화면을 열지 않는다", async () => {
  let shown = 0
  let ready = true
  let load: () => Promise<void> = async () => {}
  Object.assign(globalThis, {
    UUID: { string: () => "DEF" },
    WebView: class {
      loadHTML() {
        return load()
      }
      evaluateJavaScript() {
        return ready
      }
      present() {
        shown++
      }
    },
  })
  assert.equal(await presentLocalPage(page), "closed")
  ready = false
  assert.equal(await presentLocalPage(page), "unavailable")
  ready = true
  load = async () => {
    throw Error("load")
  }
  assert.equal(await presentLocalPage(page), "unavailable")
  let finish!: () => void
  load = () => new Promise((resolve) => {
    finish = resolve
  })
  Object.assign(globalThis, {
    Timer: {
      schedule(_ms: number, _repeat: boolean, expire: () => void) {
        queueMicrotask(expire)
        return { invalidate() {} }
      },
    },
  })
  assert.equal(await presentLocalPage(page), "unavailable")
  finish()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(shown, 1)
})
