import { readFile } from "node:fs/promises"
import { definitions, workflow } from "../../scripts/shortcuts.ts"

// 단축어에 넣은 코드와 GitHub에 올릴 서명본을 그대로 검사한다. 개인 키와 네트워크는 필요 없다.
export async function installerScenario() {
  const entry = definitions.find((d) => d.kind === "launcher")!
  const [first] = JSON.parse(JSON.stringify(workflow(entry, true).WFWorkflowActions))
  const manifest = await readFile("install/manager.json", "utf8")
  const source = await readFile("install/Cutz Test.js", "base64")
  return `
    async function launchManager() { ${first.WFWorkflowActionParameters.script.Value.string} }
    async function installerScenario() {
      const path = "/cloud/Cutz Test.js"
      const manifest = ${manifest}
      const data = Data.fromBase64String("${source}")
      const check = verifyCondition
      const raw = "https://raw.githubusercontent.com/movingwoo/cutz/refs/heads/main/install/"
      const api = "https://api.github.com/repos/movingwoo/cutz/"
      let mode = "", calls = 0
      Request.prototype.load = async function() {
        calls++
        check(this.onRedirect() === null, "리디렉션 차단")
        check(this.headers?.["User-Agent"]?.startsWith("Cutz"), "GitHub에 앱 이름 제공")
        const github = this.url.startsWith(api)
        if (github) check(this.headers.Accept === "application/vnd.github.raw+json", "GitHub 응답 형식")
        this.response = { statusCode: mode === "redirect" ? 302 : 200 }
        if (!github && mode === "fallback") this.response.statusCode = 404
        if (this.url.startsWith(raw + "manager.json?") || this.url === api + "contents/install/manager.json?ref=main") {
          const body = mode === "signature" ? { ...manifest, bytes: manifest.bytes + 1 } : manifest
          return Data.fromString(JSON.stringify(body))
        }
        check(this.url === (github ? api + "git/blobs/" : raw + "Cutz%20Test.js?blob=") + manifest.blob, "설치 파일 경로")
        if (mode === "denied") this.response.statusCode = github ? 403 : 503
        if (mode === "race") files.set(path, Data.fromString("user"))
        if (mode !== "damaged") return data
        const changed = data.getBytes()
        changed[0] ^= 1
        return Data.fromBytes(changed)
      }
      const write = FileManager.prototype.write
      FileManager.prototype.write = function(key, file) {
        check(key.endsWith(".part"), "임시 파일")
        write.call(this, key, mode === "disk" ? Data.fromString("partial") : file)
      }
      for (mode of ["redirect", "denied", "signature", "damaged", "disk"]) {
        calls = 0
        let failed = ""
        try { await launchManager() } catch (e) { failed = e.message }
        check(failed && !files.size && completed === 0, "실패 시 미설치 " + mode)
        if (mode === "redirect") check(/설치 정보.*302/.test(failed), "설치 정보 실패 원인")
        if (mode === "denied") check(/Cutz Test.js.*503.*403/.test(failed), "파일 실패 원인")
        check(calls === (mode === "denied" ? 3 : mode === "signature" ? 1 : 2), "다운로드 순서 " + mode)
      }
      mode = "race"
      calls = 0
      await launchManager()
      await launchManager()
      check(files.size === 1 && files.get(path).toRawString() === "user" && calls === 2, "동시 편집과 기존 스크립트 보존")
      files.clear()
      mode = ""
      calls = 0
      FileManager.iCloud = () => { throw Error("iCloud 없음") }
      await launchManager()
      check(files.size === 1 && files.get(path) === data && calls === 2, "로컬 설치")
      files.clear()
      calls = 0
      FileManager.iCloud = () => new FileManager()
      await launchManager()
      await launchManager()
      check(files.size === 1 && files.get(path) === data && calls === 2 && completed === 5, "첫 설치와 오프라인 재실행")
      files.clear()
      calls = 0
      mode = "fallback"
      await launchManager()
      check(files.get(path) === data && calls === 4 && completed === 6, "원본 주소 실패 시 서명된 Git 객체로 설치")
      return "OK"
    }
  `
}
