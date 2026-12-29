import { test } from "node:test"
import assert from "node:assert/strict"
import { moduleWorkflow, validateModuleName, signedModuleFile } from "../scripts/shortcuts.ts"
import { ids, readJSON } from "../scripts/pipeline.ts"
import { device, fixture } from "./support.ts"
import { deliver, receipt, confirmPending } from "../src/manager/shortcuts.ts"
import type { Admin } from "../src/contracts/manager.ts"
import { sample } from "./fixtures/modules.ts"
import { signed } from "./support.ts"
import { verify } from "../src/packages/verify.ts"
import { remember } from "../src/packages/activate.ts"
import { transaction } from "../src/packages/state.ts"

test("기존 서명 기록을 ID별로 확인하고 개발·정식 대상과 이름을 구분한다", async () => {
  for (const id of await ids()) {
    const m = await readJSON("src/automations/" + id + "/manifest.json")
    for (const dev of [false, true]) {
      const workflow = moduleWorkflow(m, dev)
      assert.deepEqual(workflow.WFWorkflowImportQuestions, [])
      assert.equal(workflow.WFWorkflowName, m.name)
      assert.ok(JSON.stringify(workflow).includes(dev ? "Cutz%20Core?cutz=" : "Cutz?cutz="))
      assert.ok(JSON.stringify(workflow).includes('"' + id + '"'))
      if (dev ? m.devICloudURL : m.iCloudURL) assert.ok((await signedModuleFile(m, dev)).length)
    }
  }
  for (const name of ["기능", "Cutz Cutz 기능", "Cutz ", "Cutz a/b"]) assert.throws(() => validateModuleName(name))
})
test("추가 대기 중 링크는 한 번만 열며 추가 확인은 JS와 독립적", async () => {
  const d = device(),
    s = fixture().candidate.descriptor
  const shortcut = {
    id: sample.id,
    name: s.manifest.name,
    version: "0.1.0",
    sha256: "a".repeat(64),
    iCloudURL: "https://www.icloud.com/shortcuts/" + "1".repeat(32),
  }
  const v = verify(d.p, sample, signed({ ...s, shortcut }))
  transaction(d.p, sample, () => remember(d.p, sample, v))
  const admin = { platform: d.p, change: <T>(fn: () => T) => fn() } as Admin
  const opened: string[] = []
  Object.assign(globalThis, {
    Alert: class {
      addCancelAction() {}
      addAction() {}
      presentAlert() {
        return 0
      }
    },
    Safari: { open: (url: string) => opened.push(url) },
  })
  try {
    await deliver(admin, v)
    await assert.rejects(deliver(admin, v))
    assert.deepEqual(opened, [shortcut.iCloudURL])
    assert.deepEqual(receipt(d.p, sample.id).pending, shortcut)
    await confirmPending(admin, sample.id)
    assert.deepEqual(receipt(d.p, sample.id).current, shortcut)
    assert.ok(!d.state().current)
  } finally {
    Reflect.deleteProperty(globalThis, "Alert")
    Reflect.deleteProperty(globalThis, "Safari")
  }
})
