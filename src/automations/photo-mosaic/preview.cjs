// 임시 스크립트와 브라우저 시험본 모두 현재 모듈을 사용한다. 서명이나 설치는 하지 않는다.
const { mkdir, writeFile } = require("node:fs/promises")
const sample = require("./sample.cjs")

async function launch(spec, id, version, ui) {
  const context = { id, settings: {}, random: () => Math.random() }
  const exit = await spec.interactive({
    ...context,
    async execute(raw) {
      const input = spec.validate(raw)
      if (!input.ok) return { ok: false, id, error: { code: "INVALID_INPUT", message: "입력값을 확인하세요." } }
      return { ok: true, id, version, data: await spec.run(input.value, context) }
    },
  }, ui)
  if (exit.kind === "failed") throw Error(exit.error.message)
}

function browser(start, create, example) {
  const $ = selector => document.querySelector(selector)
  const picker = $("#picker")
  let receive, connect
  const ready = new Promise(resolve => { connect = resolve })
  const editor = create(value => value === "ready" ? connect(value) : receive(value))
  $("#save span").textContent = "PNG 저장"
  $("#choose").onclick = () => picker.click()
  $("#retry").onclick = () => location.reload()
  picker.onchange = () => {
    const file = picker.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.onerror = () => editor.finish("사진을 읽지 못했습니다.")
    reader.onload = () => open(reader.result)
    reader.readAsDataURL(file)
    picker.value = ""
  }
  function open(data) {
    if (receive) receive(null)
    start({
      async pickPhoto() { return data },
      async openImagePage() {
        // 브라우저에서는 같은 창에서 다른 사진도 연다.
        let opening = true
        return {
          next() {
            if (opening) {
              opening = false
              return ready
            }
            return new Promise(resolve => { receive = resolve })
          },
          async call(method, ...args) {
            const value = await editor[method](...args)
            if (method === "finish" && !args[0]) {
              $("h2").textContent = "PNG 다운로드를 요청했습니다"
              $("section p").textContent = "브라우저의 다운로드 목록에서 확인하세요."
            }
            return value
          },
          async close() {},
        }
      },
      async savePhoto(png) {
        const link = document.createElement("a")
        link.href = "data:image/png;base64," + png
        link.download = "Cutz-" + Date.now() + ".png"
        document.body.append(link)
        link.click()
        link.remove()
      },
      async show(_, message) { editor.finish(message) },
    }).catch(() => editor.finish("편집 화면을 열지 못했습니다."))
  }
  open(example)
}

async function build() {
  const { compileModule } = await import("../../../scripts/pipeline.ts")
  const { editor } = await import("./editor.ts")
  const { code, manifest: { id, version, name } } = await compileModule("photo-mosaic")
  const start = `async function start(ui) {
  const module = {};
  ${Buffer.from(code).toString("utf8")}
  return (${launch})(module.exports, "${id}", "${version}", ui)
}`
  const js = `// ${name} ${version} · Scriptable 단독 시험용
${start}
await start()
Script.complete()
`
  const scriptable = JSON.stringify({
    always_run_in_app: true,
    icon: { color: "blue", glyph: "image" },
    name: name + " 시험용",
    script: js,
    share_sheet_inputs: [],
  }, null, 2)
  const example = "data:image/svg+xml;base64," + Buffer.from(sample).toString("base64")
  const script = `${start}
;(${browser})(start, send => {
${editor.script}
}, "${example}")`
  const html = `<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${name} · 단독 시험</title>
<style>
${editor.style}
#choose,#retry{background:#2265bd;font-size:14px;padding:0 14px}
#retry{margin-top:20px}
section:not([data-done]) #retry{display:none}
@media(max-width:460px){#undo span{display:none}}
</style></head><body>
${editor.body.replace("</header>",'<button id="choose">사진 선택</button><input type="file" accept="image/*" id="picker" hidden></header>')
    .replace("</section>",'<button id="retry">처음부터</button></section>')}
<script>${script.replace(/<\/script/gi, "<\\/script")}</script>
</body></html>`
  await mkdir("dist/previews", { recursive: true })
  for (const [suffix, contents] of [["js", js], ["scriptable", scriptable], ["html", html]]) {
    const path = "dist/previews/" + id + "-demo." + suffix
    await writeFile(path, contents)
    console.log(path)
  }
}
if (require.main === module) build().catch(error => { console.error(error); process.exitCode = 1 })
