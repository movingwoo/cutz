import { test } from "node:test"
import assert from "node:assert/strict"
import { device, fixture } from "./support.ts"
import { sample } from "./fixtures/modules.ts"
import { actions } from "../src/manager/ui/actions.ts"
import type { Admin } from "../src/contracts/manager.ts"
import { main } from "../src/manager/index.ts"
import { MANAGER } from "../src/contracts/package.ts"

function model() {
  const d = device()
  const session = d.install(fixture(MANAGER))
  const admin = { platform: d.p, session, change: <T>(work: () => T) => work() } as Admin
  return { d, admin }
}
test("같은 명령 모델에서 실행과 설정 변경을 한 번만 노출한다", async () => {
  const { d, admin } = model()
  assert.equal(actions(admin).length, 4)
  d.install()
  const item = actions(admin)[1].children![0]
  assert.deepEqual(item.children!.filter((c) => c.label === "실행").length, 1)
  assert.deepEqual(await item.children!.find((c) => c.label === "설정 변경")!.run!(), {
    kind: "settings",
    id: sample.id,
  })
  d.install(
    fixture(
      sample,
      2,
      'module.exports={validate:v=>({ok:true,value:v}),run:()=>({}),interactive:async()=>({kind:"done"})}',
    ),
  )
  assert.ok(!actions(admin)[1].children![0].children!.some((c) => c.label === "설정 변경"))
})
test("WebView 지연 시 기본 메뉴로 돌아가고 정상 닫기 후 창을 다시 열지 않는다", async () => {
  for (const stall of [false, true]) {
    const { admin } = model()
    let sheets = 0
    Object.assign(globalThis, {
      UUID: { string: () => admin.platform.uuid() },
      Alert: class {
        addAction() {}
        addCancelAction() {}
        presentSheet() {
          return ++sheets === 1 ? 4 : -1
        }
        presentAlert() {
          return 0
        }
      },
      Timer: {
        schedule: (_: number, __: boolean, cb: () => void) => {
          const h = setTimeout(cb, 5)
          return { invalidate: () => clearTimeout(h) }
        },
      },
      WebView: class {
        loadHTML() {
          return stall ? new Promise(() => {}) : Promise.resolve()
        }
        evaluateJavaScript() {
          return true
        }
        present() {}
      },
    })
    try {
      assert.deepEqual(await main(admin), { kind: "done" })
      assert.equal(sheets, stall ? 2 : 1)
    } finally {
      for (const name of ["Alert", "Timer", "WebView", "UUID"]) Reflect.deleteProperty(globalThis, name)
    }
  }
})
test("탭 화면은 허용한 일회성 동작만 받아 창을 닫은 뒤 실행한다", async () => {
  const { admin, d } = model()
  d.install()
  const { web } = await import("../src/manager/ui/web.ts")
  let closed = false
  Object.assign(globalThis, {
    UUID: { string: () => d.p.uuid() },
    WebView: class {
      html = ""
      shouldAllowRequest!: (request: { url: string }) => boolean
      async loadHTML(html: string) {
        this.html = html
      }
      async evaluateJavaScript() {
        return true
      }
      async present() {
        assert.ok(!this.shouldAllowRequest({ url: "https://example.org" }))
        const found = this.html.match(/"label":"실행","url":"([^"]+)"/)
        assert.ok(found)
        assert.ok(!this.shouldAllowRequest({ url: found[1] }))
        this.shouldAllowRequest({ url: found[1].replace(/\d+$/, "0") })
        closed = true
      }
    },
  })
  try {
    const action = await web(actions(admin))
    assert.ok(closed)
    assert.deepEqual(await action!.run!(), { kind: "interactive", id: sample.id })
  } finally {
    for (const k of ["UUID", "WebView"]) Reflect.deleteProperty(globalThis, k)
  }
})
