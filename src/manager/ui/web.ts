import type { Action } from "./actions.ts"
import { page } from "./page.ts"
import { duringStartup, localPage } from "../../sdk/ui/web.ts"

export async function web(tabs: Action[]) {
  const view = new WebView()
  const leaves: Action[] = []
  function collect(items: Action[]) {
    for (const item of items) {
      if (item.children) collect(item.children)
      else leaves.push(item)
    }
  }
  collect(tabs)
  let chosen: Action | undefined
  const urls = localPage(
    view,
    leaves.map((a) => a.label),
    (index) => {
      chosen = leaves[index]
    },
  )
  function model(item: Action): object {
    return {
      label: item.label,
      detail: item.detail,
      children: item.children?.map(model),
      url: urls[leaves.indexOf(item)],
    }
  }
  await duringStartup(async () => {
    await view.loadHTML(page(tabs.map(model)))
    if ((await view.evaluateJavaScript('document.querySelectorAll("nav button").length===4', false)) !== true)
      throw Error("탭 화면 준비 실패")
  })
  // 화면 표시 후 문서가 초기화되면 같은 로컬 HTML 안의 초기 화면이 복구된다.
  await view.present(false)
  return chosen
}
