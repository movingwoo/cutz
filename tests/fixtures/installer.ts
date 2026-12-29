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
      let mode = "", calls = 0
      Request.prototype.load = async function() {
        calls++
        check(this.onRedirect() === null, "리디렉션 차단")
        this.response = { statusCode: mode === "redirect" ? 302 : 200 }
        if (this.url === "https://raw.githubusercontent.com/movingwoo/cutz/main/install/manager.json") {
          const body = mode === "signature" ? { ...manifest, bytes: manifest.bytes + 1 } : manifest
          return Data.fromString(JSON.stringify(body))
        }
        check(this.url === "https://api.github.com/repos/movingwoo/cutz/git/blobs/" + manifest.blob, "고정된 Git 객체")
        check(this.headers.Accept === "application/vnd.github.raw+json", "GitHub 응답 형식")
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
      for (mode of ["redirect", "signature", "damaged", "disk"]) {
        calls = 0
        let failed = false
        try { await launchManager() } catch { failed = true }
        check(failed && !files.size && completed === 0, "실패 시 미설치 " + mode)
        check(calls === (mode === "redirect" || mode === "signature" ? 1 : 2), "다운로드 순서 " + mode)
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
      return "OK"
    }
  `
}
