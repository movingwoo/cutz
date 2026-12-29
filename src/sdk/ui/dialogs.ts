function dialog(title: string, message: string) {
  const alert = new Alert()
  alert.title = title
  alert.message = message
  return alert
}
export function choose(title: string, message: string, labels: string[], cancel = "취소") {
  const alert = dialog(title, message)
  for (const label of labels) alert.addAction(label)
  alert.addCancelAction(cancel)
  return alert.presentSheet()
}
export async function confirm(title: string, message: string, label: string, destructive = false) {
  const alert = dialog(title, message)
  if (destructive) alert.addDestructiveAction(label)
  else alert.addAction(label)
  alert.addCancelAction("취소")
  return (await alert.presentAlert()) === 0
}
export async function show(title: string, message: string, extra?: string) {
  const alert = dialog(title, message)
  alert.addAction("확인")
  if (extra) alert.addAction(extra)
  return (await alert.presentAlert()) === 1 && !!extra
}
export async function ask(
  title: string,
  fields: { label: string; value: string }[],
  submit: string,
  message = "",
) {
  const alert = dialog(title, message)
  for (const { label, value } of fields) alert.addTextField(label, value)
  alert.addAction(submit)
  alert.addCancelAction("취소")
  if ((await alert.presentAlert()) !== 0) return null
  return fields.map((_, i) => alert.textFieldValue(i))
}
