import { test } from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import type { Dictionary } from "../../contracts/request.ts"
import spec from "./index.ts"
import images from "./images.json" with { type: "json" }
import { initial } from "./ui.ts"

const answers = [
  ["아니.", "561bc0f3cef93c28c4df2dc590b2b6b8412a17977622a20b9f89dc1621ec9226"],
  ["안돼.", "a1d423489b18d39146d4d91ecca2c21bfb719d5b376dddd0e787eab5a74bcd34"],
  ["그래.", "f7a2509f26a9991b4d43cd21ea2236a622125c0a9c0aa8c82a0ffde51581abde"],
  ["응.", "19549a20f046d3637f44ee2f11904693fcde925e8390177d9aed42a9b0bb86ea"],
]

test("텍스트 기본 문구는 직접 입력용이다. 빈 질문과 잘못된 호출은 추첨하지 않는다", () => {
  assert.equal(initial, "마법의 소라고둥님, ")
  for (const raw of [{}, { text: 1 }, { text: " " }, { text: "a", extra: 1 }])
    assert.ok(!spec.validate(raw as Dictionary).ok)
})
test("각 1/4 구간에서 원본 JPEG 한 장과 해당 대사만 선택한다", async () => {
  let calls = 0
  for (const [i, [text, hash]] of answers.entries()) {
    for (const n of [i / 4, (i + 1) / 4 - Number.EPSILON]) {
      const data = await spec.run(
        { text: "질문" },
        {
          id: "magic-conch",
          settings: {},
          random: () => {
            calls++
            return n
          },
        },
      )
      assert.deepEqual(data, { index: i + 1, text })
      const file = ("magic_conch_" + data.index + ".jpeg") as keyof typeof images
      assert.equal(createHash("sha256").update(images[file], "base64").digest("hex"), hash)
    }
  }
  assert.equal(calls, 8)
})
