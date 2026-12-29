import type { Registry, ShortcutInfo } from "./contracts.ts"

// 한 서명본을 각각의 모듈 이름으로 내보낸다. 상태와 버전 확인은 모듈 ID별로 분리한다.
export function shortcutList(registry?: Registry): ShortcutInfo[] {
  const files = registry?.shortcuts ?? []
  const template = files.find((f) => f.kind === "template")
  if (!template || !registry) return files
  return [
    ...registry.modules.map(({ id, name, description }) => ({
      ...template,
      id,
      name,
      description,
      kind: "linked" as const,
    })),
    ...files.filter((f) => f.kind !== "template"),
  ]
}

export function usesTemplate(file: ShortcutInfo) {
  return file.kind === "linked" && file.asset !== file.id + "-" + file.version + ".shortcut"
}
