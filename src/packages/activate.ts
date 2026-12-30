import type { Platform, Ref, State, Target, Verified } from "../contracts/package.ts"
import { ensure } from "./errors.ts"
import { isHash, pathFor } from "./format.ts"
import { verifyFile } from "./crypto.ts"
import { putJson, readJson, replace } from "./io.ts"
import { checkAdvance, installDir, load, readSigned, settings, verify } from "./verify.ts"
import { expectState, transaction, writeSettings, type Transaction } from "./state.ts"

const seenRoot = (t: Target) => "seen/" + t.kind + "/" + t.id + "/"
// 서명한 목록을 다시 받았을 때의 비교용이다. 활성화할 때는 latest로 원본을 검증한다.
export function matchesLatest(p: Platform, t: Target, hash: string) {
  pathFor(t)
  return readJson(p, seenRoot(t) + "latest.json") === hash
}

export function latest(p: Platform, t: Target) {
  pathFor(t)
  const root = seenRoot(t)
  const hash = readJson(p, root + "latest.json")
  if (hash === undefined) return
  ensure(isHash(hash))
  const candidate = verify(p, t, readSigned(p, root + hash + "/"))
  ensure(candidate.hash === hash)
  return candidate
}
function storeSigned(p: Platform, dir: string, v: Verified) {
  replace(p, dir + "descriptor.json", v.bytes)
  replace(p, dir + "descriptor.sig", v.signature)
}
// 호출자는 해당 ID의 잠금 안에서만 최고 발행 기록을 변경한다.
export function remember(p: Platform, t: Target, v: Verified) {
  const old = latest(p, t)
  const checked = verify(p, t, v)
  if (old?.hash === checked.hash) return
  if (old) checkAdvance(old, checked)
  const root = seenRoot(t)
  storeSigned(p, root + checked.hash + "/", checked)
  putJson(p, root + "latest.json", checked.hash)
}
export function stage(p: Platform, t: Target, v: Verified, code: Uint8Array) {
  const dir = pathFor(t) + "staging/" + p.uuid() + "/"
  verifyFile(code, v.descriptor)
  try {
    storeSigned(p, dir, v)
    p.storage.write(dir + "index.js", code)
    verifyFile(p.storage.read(dir + "index.js"), v.descriptor)
    ensure(verify(p, t, readSigned(p, dir)).hash === v.hash)
    return dir
  } catch (e) {
    p.storage.remove(dir.slice(0, -1))
    throw e
  }
}
function healthy(p: Platform, t: Target, ref?: Ref) {
  if (!ref) return
  try {
    load(p, t, ref)
    return ref
  } catch {
    return
  }
}
export function activate(
  p: Platform,
  t: Target,
  tx: Transaction,
  expected: State,
  v: Verified,
  dir: string,
  repair = false,
  reuse = false,
  resetSettings = false,
) {
  const { state } = tx
  expectState(state, expected)
  if (repair)
    ensure(state.current?.descriptorHash === v.hash && state.current.sha256 === v.descriptor.sha256, "BUSY")
  else ensure(latest(p, t)?.hash === v.hash, "BUSY")
  const d = v.descriptor
  const ref: Ref = {
    installId: p.uuid(),
    descriptorHash: v.hash,
    sha256: d.sha256,
    version: d.manifest.version,
    revision: d.revision,
  }
  const dest = installDir(t, ref)
  for (const file of ["descriptor.json", "descriptor.sig", "index.js"]) {
    ensure(!p.storage.read(dest + file))
    p.storage.move(dir + file, dest + file)
  }
  const saved = state.current ?? (reuse ? state.retained : undefined)
  if (!resetSettings && saved?.settingsId && d.hasSettings)
    Object.assign(ref, writeSettings(p, t, settings(p, t, saved)))
  load(p, t, ref)
  const old = !repair && healthy(p, t, state.current)
  const previous = old || healthy(p, t, state.previous)
  return tx.commit({ current: ref, previous }, !!state.current && !old)
}
export function restore(p: Platform, t: Target, expected: State) {
  return transaction(p, t, (tx) => {
    expectState(tx.state, expected)
    const current = tx.state.previous
    ensure(current && current.descriptorHash === expected.previous?.descriptorHash)
    load(p, t, current)
    const previous = healthy(p, t, tx.state.current)
    return tx.commit({ current, previous }, !previous)
  })
}
export function repairCandidate(p: Platform, t: Target, ref: Ref) {
  const signed = verify(p, t, readSigned(p, installDir(t, ref)))
  ensure(signed.hash === ref.descriptorHash && signed.descriptor.sha256 === ref.sha256)
  return signed
}
