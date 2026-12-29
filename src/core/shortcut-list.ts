import type { Registry, ShortcutInfo } from "./contracts.ts"

// 링크에 이름과 ID가 설정된 경우에도 추가 확인과 버전 관리는 공통 실행기와 같다.
type ShortcutEntry = ShortcutInfo & { preconfigured?: boolean }

// 한 서명본을 각각의 모듈 이름으로 내보낸다. 상태와 버전 확인은 모듈 ID별로 분리한다.
export function shortcutList(registry?: Registry): ShortcutEntry[] {
  const files = registry?.shortcuts ?? []
  const installed = files.find((f) => f.kind === "template")
  if (!installed || !registry) return files
  const core = registry.coreTemplate
  const template = core
    ? { ...installed, sha256: core.sha256, bytes: core.bytes, iCloudURL: undefined }
    : installed
  return [
    ...registry.modules.map(({ id, name, description, iCloudURL }) => ({
      ...template,
      id,
      name,
      description,
      iCloudURL: iCloudURL ?? template.iCloudURL,
      preconfigured: !!iCloudURL,
      kind: "linked" as const,
    })),
    ...files.filter((f) => f.kind !== "template"),
  ]
}

export function usesTemplate(file: ShortcutInfo) {
  return file.kind === "linked" && file.asset !== file.id + "-" + file.version + ".shortcut"
}
