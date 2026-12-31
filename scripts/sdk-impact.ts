import { existsSync } from "node:fs"
import { readFile, readdir } from "node:fs/promises"
import { pathToFileURL } from "node:url"
import { installerKey, githubRepository } from "../src/host/installer.ts"
import { digest } from "../src/packages/crypto.ts"
import { githubDir, hasPackage } from "./delivery.ts"
import { compileBase, compileModule, ids, localDir, localPublicKeyFile, readPackage, trust } from "./pipeline.ts"

// 빌드 입력이 바뀌어도 번들에서 제거될 수 있다. 서명이나 파일 쓰기 없이 실제 JS를 비교한다.
export async function sdkImpact(directory: string, publicKey: string, repository = "") {
  const verifier = trust(publicKey)
  const results = []
  for (const id of ["host", "manager", ...await ids()]) {
    const product = id === "host" || id === "manager"
      ? await compileBase(id, publicKey, repository)
      : await compileModule(id)
    const target = product.manifest
    const before = hasPackage(directory, target)
      ? (await readPackage(directory, target, verifier)).descriptor
      : undefined
    const hash = digest(product.code)
    results.push({
      id,
      previous: before?.sha256,
      hash,
      version: target.version,
      inputs: product.inputs.filter(path => path.startsWith("src/sdk/")).sort(),
    })
  }
  const inputs = new Set(results.flatMap(result => result.inputs))
  const unused = (await readdir("src/sdk", { recursive: true }))
    .filter(file => file.endsWith(".ts") && !file.endsWith(".d.ts") && !inputs.has("src/sdk/" + file))
    .sort()
  return { results, unused }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  if (args.length > 1 || (args.length && args[0] !== "--local")) throw Error("sdk:impact [--local]")
  const local = args.includes("--local")
  const directory = local ? localDir : githubDir
  const publicKey = local && existsSync(localPublicKeyFile)
    ? (await readFile(localPublicKeyFile, "utf8")).trim()
    : installerKey
  const { results, unused } = await sdkImpact(directory, publicKey, local ? "" : githubRepository)
  console.log("JS 비교 기준", directory)
  for (const { id, version, previous, hash, inputs } of results) {
    const status = !previous ? "신규" : previous === hash ? "유지" : "변경"
    console.log(status, id, version, "·", inputs.map(path => path.slice("src/sdk/".length)).join(", "))
  }
  if (unused.length) console.log("현재 빌드에 포함되지 않은 SDK 파일", unused.join(", "))
}
