import { randomIndex } from "../../sdk/numbers.ts"
import { defineModule } from "../../sdk/define-module.ts"
import { question, display } from "./ui.ts"

const answers = [
  { file: "magic_conch_1.jpeg", text: "아니." },
  { file: "magic_conch_2.jpeg", text: "안돼." },
  { file: "magic_conch_3.jpeg", text: "그래." },
  { file: "magic_conch_4.jpeg", text: "응." },
] as const

export default defineModule<{ text: string }, { index: number; text: string }>({
  validate(raw) {
    if (Object.keys(raw).length !== 1 || typeof raw.text !== "string" || !raw.text.trim()) return { ok: false }
    return { ok: true, value: { text: raw.text } }
  },
  run(_, context) {
    const position = randomIndex(context, answers.length)
    return { index: position + 1, text: answers[position].text }
  },
  async interactive(ctx) {
    const text = await question()
    if (!text) return { kind: "cancelled" }
    const result = await ctx.execute({ text }, { kind: "submit", sequence: 1 })
    if (!result.ok) return { kind: "failed", error: result.error }
    await display(answers[result.data.index - 1].file, result.data.text)
    return { kind: "done" }
  },
})
