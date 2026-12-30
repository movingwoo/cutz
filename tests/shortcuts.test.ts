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

test("모듈마다 하나의 Cutz Core 실행 주소와 이름, 서명 기록을 확인한다", async () => {
  for (const id of await ids()) {
    const m = await readJSON("src/automations/" + id + "/manifest.json")
    const workflow = moduleWorkflow(m)
    assert.deepEqual(workflow.WFWorkflowImportQuestions, [])
    assert.equal(workflow.WFWorkflowName, m.name)
    assert.ok(JSON.stringify(workflow).includes("Cutz%20Core?cutz="))
    assert.ok(JSON.stringify(workflow).includes('"' + id + '"'))
    if (m.iCloudURL) assert.ok((await signedModuleFile(m)).length)
  }
  for (const name of ["기능", "Cutz Cutz 기능", "Cutz ", "Cutz a/b"]) assert.throws(() => validateModuleName(name))
})
test("단축어를 받을 때 링크는 한 번만 열며 설치 확인과 모듈 연동은 독립적이다", async () => {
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
