// 설치본을 바꾸지 않고 같은 모듈을 Scriptable과 브라우저에서 시험한다.
const { mkdir, writeFile } = require("node:fs/promises")

async function launch(spec, id, version, ui) {
  const context = { id, settings: {} }
  const result = await spec.interactive({
    ...context,
    async execute(raw) {
      const input = spec.validate(raw)
      if (!input.ok) return { ok: false, id, error: { code: "INVALID_INPUT", message: "입력값을 확인하세요." } }
      return { ok: true, id, version, data: await spec.run(input.value, context) }
    },
  }, ui)
  if (result.kind === "failed") throw Error(result.error.message)
}

// 브라우저에서는 파일 앱 대신 예제 사진과 다운로드 링크를 제공한다.
function browser(start, create) {
  let receive, file
  const editor = create(value => receive(value), {
    canShare: () => true,
    async share({ files }) {
      file = files[0]
      await new Promise(resolve => setTimeout(resolve, 0))
    },
  })
  document.querySelector("#save").textContent = "GIF 만들기"
  const example = document.querySelector("#files")
  example.textContent = "예제 8장으로 시작"
  example.onclick = async () => {
    example.disabled = true
    const files = new DataTransfer(), canvas = document.createElement("canvas")
    canvas.width = 720
    canvas.height = 540
    const ctx = canvas.getContext("2d")
    for (let i = 0; i < 8; i++) {
      const sky = ctx.createLinearGradient(0, 0, 0, 340)
      sky.addColorStop(0, "#25468e")
      sky.addColorStop(0.66, "#e597af")
      sky.addColorStop(1, "#ffbd79")
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, 720, 360)
      ctx.fillStyle = "#ffedab"
      ctx.beginPath()
      ctx.arc(360, 365 - 32 * i, 67, 0, 2 * Math.PI)
      ctx.fill()
      ctx.fillStyle = "#28528e"
      ctx.beginPath()
      ctx.moveTo(0, 188)
      ctx.lineTo(300, 360)
      ctx.lineTo(720, 224)
      ctx.lineTo(720, 360)
      ctx.lineTo(0, 360)
      ctx.fill()
      ctx.fillStyle = "#102f68"
      ctx.fillRect(0, 340, 720, 200)
      ctx.fillStyle = "#ffd39b"
      for (let y = 344; y < 540; y += 12) {
        const w = 38 + 3 * i + 35 * Math.sin(y * 3 + i)
        ctx.fillRect(360 - w + 24 * Math.sin(y + i), y, w * 2, 5)
      }
      const blob = await new Promise(resolve => canvas.toBlob(resolve))
      files.items.add(new File([blob], i + ".png", { type: "image/png" }))
    }
    const picker = document.querySelector("#picker")
    picker.files = files.files
    picker.dispatchEvent(new Event("change"))
    example.disabled = false
  }
  start({
    async openImagePage() {
      return {
        next: () => new Promise(resolve => { receive = resolve }),
        call: (method, ...args) => editor[method](...args),
        async close() {},
      }
    },
    show: (_, text) => editor.stop(text),
  }).then(() => {
    if (!file) return
    const link = document.createElement("a")
    link.href = URL.createObjectURL(file)
    link.download = file.name
    link.textContent = "GIF 다운로드"
    link.className = "primary"
    document.querySelector("#status h1").textContent = "GIF 준비 완료"
    document.querySelector("#status p").textContent = "아래 버튼으로 저장하세요."
    const reset = document.createElement("button")
    reset.textContent = "처음부터"
    reset.onclick = () => location.reload()
    document.querySelector("#status").append(link, reset)
  }).catch(() => editor.stop("편집기를 열지 못했습니다."))
}

async function build() {
  const { compileModule } = await import("../../../scripts/pipeline.ts")
  const { editor } = await import("./editor.ts")
  const { code, manifest: { id, version, name } } = await compileModule("make-gif")
  const page = editor()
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
    icon: { color: "blue", glyph: "images" },
    name: name + " 시험용",
    script: js,
    share_sheet_inputs: [],
  }, null, 2)
  const script = `${start}
;(${browser})(start, (send, navigator) => {
${page.script}
})`
  const html = `<!doctype html><html lang="ko"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${name} · 단독 시험</title>
<style>${page.style}
#status a{display:grid;place-items:center;text-decoration:none;border-radius:13px;font-weight:650;margin-bottom:12px}
</style></head><body>${page.body}
<script>${script.replace(/<\/script/gi, "<\\/script")}</script></body></html>`
  await mkdir("dist/previews", { recursive: true })
  for (const [ext, data] of [["js", js], ["scriptable", scriptable], ["html", html]]) {
    const path = "dist/previews/" + id + "-demo." + ext
    await writeFile(path, data)
    console.log(path)
  }
}
if (require.main === module) build().catch(error => { console.error(error); process.exitCode = 1 })
