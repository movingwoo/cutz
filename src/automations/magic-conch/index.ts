import type { AutomationContext, Dictionary } from "../../core/contracts.ts"
import images from "./images.json" with { type: "json" }
import { reveal } from "./reveal.ts"

const answers = [
  { file: "magic_conch_1.jpeg", text: "아니." },
  { file: "magic_conch_2.jpeg", text: "안돼." },
  { file: "magic_conch_3.jpeg", text: "그래." },
  { file: "magic_conch_4.jpeg", text: "응." },
] as const

export function run(input: Dictionary, context?: AutomationContext) {
  if (typeof input.text !== "string" || !input.text.trim()) throw Error("질문을 입력하세요.")
  const position = Math.floor(Math.random() * answers.length)
  const { file, text } = answers[position]
  context?.setImage?.({ jpeg: images[file], css: reveal, hideTitle: true })
  return { index: position + 1, text }
}
