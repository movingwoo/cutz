// 기존 설치본을 건드리지 않고 실제 모듈의 입력, 추첨, 결과 화면을 그대로 실행한다.
const { mkdir, writeFile } = require("node:fs/promises")

async function launch(spec, id, version, ui) {
  const context = { id, settings: {}, random: () => Math.random() }
  const exit = await spec.interactive({
    id, settings: context.settings,
    async execute(raw) {
      const input = spec.validate(raw)
      if (!input.ok) return { ok: false, id, error: { code: "INVALID_INPUT", message: "입력값을 확인하세요." } }
      return { ok: true, id, version, data: await spec.run(input.value, context) }
    },
  }, ui)
  if (exit.kind === "failed") throw Error(exit.error.message)
}

async function build() {
  const { compileModule } = await import("../../../scripts/pipeline.ts")
  const { localHTML } = await import("../../sdk/ui/web.ts")
  const { gamePage } = await import("./page.ts")
  const { code, manifest: { id, name, version } } = await compileModule("ladder-game")
  const start = `async function start(ui) {
  const module = {};
  ${Buffer.from(code).toString("utf8")}
  return (${launch})(module.exports, "${id}", "${version}", ui)
}`
  const js = `// ${name} ${version} · Scriptable 단독 시험용
${start}
try {
  await start()
} finally {
  Script.complete()
}
`
  const scriptable = JSON.stringify({
    always_run_in_app: true,
    icon: { color: "blue", glyph: "star" },
    name: name + " 시험용",
    script: js,
    share_sheet_inputs: [],
  }, null, 2)

  // 브라우저에서는 기기 창을 띄우지 않고 현재 문서에서 같은 메시지를 주고받는다.
  const script = `${start}
let receive
const send=value=>receive(value)
const editor=(()=>{${gamePage.script}})()
start({
  async open(){
    return {
      next:()=>new Promise(resolve=>{receive=resolve}),
      async call(method,...args){return editor[method](...args)},
      async close(){}
    }
  }
}).catch(()=>editor.stop("사다리를 열지 못했습니다."))`
  const html = localHTML({ ...gamePage, script: script.replace(/<\/script/gi, "<\\/script") }, false)
    .replace("<head>", "<head><title>" + name + " · 미리보기</title>")
  await mkdir("dist/previews", { recursive: true })
  for (const [ext, data] of [["js", js], ["scriptable", scriptable], ["html", html]]) {
    const path = "dist/previews/" + id + "-demo." + ext
    await writeFile(path, data)
    console.log(path)
  }
}

if (require.main === module) build().catch(error => { console.error(error); process.exitCode = 1 })
