import type { Manifest, Target } from "../../src/contracts/package.ts"

export const sample = { kind: "module", id: "test-value" } as const
export const other = { kind: "module", id: "test-other" } as const
export function fixtureManifest(t: Target): Manifest {
  return {
    ...t,
    name: "Cutz " + t.id,
    version: "0.0.1",
    description: "시험 모듈",
    changes: "검증용",
    hostApi: 2,
    permissions: [],
    requiredApps: [],
    networkHosts: [],
  }
}
export const definitions = {
  main: 'module.exports={main:async()=>({kind:"done"})}',
  simple: `module.exports={
    validate:raw=>({ok:true,value:raw}),
    run:(input,ctx)=>({text:input.text||"기본 응답",limit:ctx.settings.limit??80}),
    settings:async()=>({kind:"save",value:{limit:70}}),
    interactive:async ctx=>{await ctx.execute({},{kind:"submit",sequence:1});return {kind:"done"}}
  }`,
}
