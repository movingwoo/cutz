import { ask } from "../../sdk/ui/dialogs.ts"
import { imageDialog } from "../../sdk/ui/animation.ts"
import images from "./images.json" with { type: "json" }
import { reveal } from "./reveal.ts"

const title = "Cutz 마법의 소라고둥"
export const initial = "마법의 소라고둥님, "
export async function question() {
  const values = await ask(title, [{ label: "질문", value: initial }], "실행")
  return values?.[0].trim() ? values[0] : undefined
}
export function display(file: keyof typeof images, text: string) {
  return imageDialog()(title, text, { jpeg: images[file], css: reveal, hideTitle: true })
}
