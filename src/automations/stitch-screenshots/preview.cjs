// 개발용 실행 파일만 만든다. 서명 키, 설치본, 단축어, 동기화 폴더는 사용하지 않는다.
const { mkdir, writeFile } = require("node:fs/promises")
const { samples } = require("./web.cjs")

async function start(spec, id, version, screen) {
  const context = { id, settings: {}, random: () => Math.random() }
  const result = await spec.interactive({
    ...context,
    async execute(raw) {
      const input = spec.validate(raw)
      if (!input.ok) return { ok: false, id, error: { code: "INVALID_INPUT", message: "입력값을 확인하세요." } }
      return { ok: true, id, version, data: await spec.run(input.value, context) }
    },
  }, screen)
  if (result.kind === "failed") throw Error(result.error.message)
}

// 브라우저에서는 파일 선택과 저장, 화면 메시지 전달만 대체한다.
function browser(launch, createEditor, samples) {
  const get = id => document.getElementById(id)
  let receive
  const editor = createEditor(value => receive(value))
  get("photo").hidden = true
  get("save").className = "primary"
  get("reset").onclick = () => location.reload()
  const single = get("single"), again = get("again"), merge = get("merge")
  const picker = document.createElement("input")
  picker.type = "file"
  picker.accept = "image/*"
  single.onclick = () => picker.click()
  single.style.marginBottom = "0"
  picker.onchange = async () => {
    const file = picker.files[0]
    if (!file) return
    picker.value = ""
    single.disabled = get("choose").disabled = example.disabled = again.disabled = merge.disabled = true
    try {
      const result = await editor.add(file.name, file)
      if (result !== true) return alert(result)
      editor.order()
      again.textContent = "사진 추가"
      again.hidden = get("files").childElementCount >= 10
      again.onclick = single.onclick
    } catch {
      alert("사진을 불러오지 못했습니다.")
    } finally {
      single.disabled = get("choose").disabled = example.disabled = again.disabled = false
      merge.disabled = get("files").childElementCount === 1
    }
  }
  const example = document.createElement("button")
  example.textContent = "예제 3장으로 시작"
  example.style.marginBottom = "auto"
  single.after(example)
  example.onclick = () => {
    const files = new DataTransfer()
    for (const [i, data] of samples({ starts: [0, 403, 809], width: 390, height: 744 }).entries()) {
      const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0))
      files.items.add(new File([bytes], "산책 모임 " + (i + 1) + ".png", { type: "image/png" }))
    }
    get("picker").files = files.files
    get("picker").dispatchEvent(new Event("change"))
  }
  const info = (_, text) => editor.stop(text)
  launch({
    async openImagePage() {
      return {
        call: (method, ...args) => editor[method](...args),
        next: () => new Promise(resolve => { receive = resolve }),
        async close() {},
      }
    },
    async exportPNG(data, name) {
      const link = document.createElement("a")
      link.id = "download"
      link.className = "primary"
      link.textContent = "PNG 저장"
      link.download = name
      link.href = "data:image/png;base64," + data
      get("progress").querySelector("p").textContent = "아래 버튼으로 저장하세요."
      get("progress").append(link)
      return true
    },
    show: info,
  }).catch(() => info(null, "화면을 열지 못했습니다. 다시 시도하세요."))
}

async function build() {
  const { compileModule } = await import("../../../scripts/pipeline.ts")
  const { editor } = await import("./editor.ts")
  const { code, manifest: { id, version, name } } = await compileModule("stitch-screenshots")
  const launch = `async function launch(screen) {
  const module = {};
  ${Buffer.from(code).toString("utf8")}
  return (${start})(module.exports, ${JSON.stringify(id)}, ${JSON.stringify(version)}, screen)
}`
  const script = `// ${name} ${version} · Scriptable 단독 시험용
${launch}
await launch()
Script.complete()
`
  const embedded = `${launch}
;(${browser})(launch, send => {
${editor.script}
}, ${samples})`
  const html = `<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${name} · 단독 시험</title>
<style>
${editor.style}
body{min-height:100vh;min-height:100dvh}
main{height:calc(100vh - 56px);height:calc(100dvh - 56px)}
#tools{height:56px;padding:6px 16px;max-width:840px;margin:auto;display:flex;align-items:center;justify-content:space-between}
#tools span{color:#c9dfff;font-size:14px}
#reset{background:none;font-size:14px}
#download{display:grid;place-items:center;text-decoration:none;border-radius:14px;padding:12px;margin-top:20px}
</style></head><body>
<div id="tools"><span>Cutz · 단독 시험 ${version}</span><button id="reset">처음부터</button></div>
${editor.body}
<script>${embedded.replace(/<\/script/gi, "<\\/script")}</script>
</body></html>`
  await mkdir("dist/previews", { recursive: true })
  for (const [suffix, data] of [["js", script], ["html", html]]) {
    const path = "dist/previews/" + id + "-demo." + suffix
    await writeFile(path, data)
    console.log(path)
  }
}
if (require.main === module) build().catch(error => { console.error(error); process.exitCode = 1 })
