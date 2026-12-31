import { test } from "node:test"
import assert from "node:assert/strict"
import { setImmediate as tick } from "node:timers/promises"
import { Script } from "node:vm"
import { imageDialog, imagePage } from "../src/sdk/ui/animation.ts"
import { cardHTML } from "../src/sdk/ui/card.ts"

test("결과 화면과 카드의 스크립트는 태그가 포함된 결과도 데이터로만 읽는다", () => {
  const value = "</script><script>alert(1)</script>"
  for (const html of [
    imagePage(value, value, { svg: "<svg></svg>", animation: value }),
    imagePage(value, value, { jpeg: "ABC" }),
    cardHTML({ title: value, text: value, buttons: [value] }, [value]),
  ]) {
    assert.match(html, /default-src 'none'/)
    assert.ok(!html.includes(value))
    assert.equal(html.split("<script>").length, 2)
    new Script(html.split("<script>")[1].split("</script>")[0])
  }
})

test("다시 굴린 결과의 로딩 실패와 사용자 닫기를 구분하고 결과를 한 번만 표시한다", async t => {
  t.after(() => {
    for (const name of ["WebView", "UUID", "Alert"]) Reflect.deleteProperty(globalThis, name)
  })
  for (const fail of [true, false]) {
    let dismiss!: () => void
    let loads = 0
    const messages: string[] = []
    Object.assign(globalThis, {
      UUID: { string: () => "roll" + loads },
      WebView: class {
        shouldAllowRequest!: (request: { url: string }) => boolean
        async loadHTML(html: string) {
          loads++
          if (loads === 1) {
            const url = html.match(/cutz-action:\/\/local\/roll0\/0/)![0]
            this.shouldAllowRequest({ url })
            this.shouldAllowRequest({ url })
          } else if (fail) throw Error("새 결과 로딩 실패")
          else dismiss()
        }
        present() { return new Promise<void>(resolve => { dismiss = resolve }) }
      },
      Alert: class {
        message!: string
        addAction() {}
        async presentAlert() { messages.push(this.message); return messages.length === 1 ? 1 : 0 }
      },
    })
    const display = imageDialog()
    const image = { svg: "<svg/>", repeat: { label: "다시 굴리기", delayMs: 0 } }
    assert.equal(await display("주사위", "1", image), true)
    const next = display("주사위", "2", image)
    await tick()
    assert.equal(messages.length, 0, "표시 중인 창 위에 기본 창을 열지 않는다")
    dismiss()
    assert.equal(await next, fail)
    assert.equal(await display("주사위", "3", image), false)
    assert.deepEqual(messages, fail ? ["2", "3"] : [])
    assert.equal(loads, 2)
  }
})

test("다시 굴린 결과가 5초 뒤에 열려도 같은 창에서 다음 입력을 받고 결과를 중복 표시하지 않는다", async t => {
  t.after(() => {
    for (const name of ["WebView", "UUID", "Alert", "Timer"]) Reflect.deleteProperty(globalThis, name)
  })
  let expire: (() => void) | undefined
  let finish!: () => void, dismiss!: () => void, repeat!: () => void
  let loads = 0
  const messages: string[] = []
  Object.assign(globalThis, {
    UUID: { string: () => "roll" + loads },
    Timer: {
      schedule(ms: number, _repeat: boolean, fire: () => void) {
        assert.equal(ms, 5000)
        expire = fire
        return { invalidate() { expire = undefined } }
      },
    },
    WebView: class {
      shouldAllowRequest!: (request: { url: string }) => boolean
      async loadHTML(html: string) {
        const url = html.match(/cutz-action:\/\/local\/roll\d+\/0/)![0]
        repeat = () => this.shouldAllowRequest({ url })
        if (++loads === 1) repeat()
        else await new Promise<void>(resolve => { finish = resolve })
      }
      present() { return new Promise<void>(resolve => { dismiss = resolve }) }
    },
    Alert: class {
      message!: string
      addAction() {}
      async presentAlert() { messages.push(this.message); return 0 }
    },
  })
  const display = imageDialog()
  const image = { svg: "<svg/>", repeat: { label: "다시 굴리기", delayMs: 0 } }
  assert.equal(await display("주사위", "1", image), true)
  for (const result of ["2", "3"]) {
    const next = display("주사위", result, image)
    expire?.()
    await tick()
    finish()
    await tick()
    if (result === "2") repeat()
    else dismiss()
    assert.equal(await Promise.race([next, tick()]), result === "2")
  }
  assert.deepEqual(messages, [])
  assert.equal(loads, 3)
})
