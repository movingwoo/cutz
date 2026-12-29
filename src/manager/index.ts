import type { ManageRequest, ManagerRequest, ManagerServices, RunRequest, RunResult } from "../core/contracts.ts"
import { runModule } from "./runner.ts"
import { dashboard } from "./ui/dashboard.ts"

export function main(request: ManageRequest, services: ManagerServices): Promise<void>
export function main(request: RunRequest, services: ManagerServices): Promise<RunResult>
export function main(request: ManagerRequest, services: ManagerServices) {
  return request.kind === "run" ? runModule(request, services) : dashboard(services)
}
