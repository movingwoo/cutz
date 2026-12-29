import type { RunRequest } from "../contracts/request.ts"
import { dictionary, exact, record } from "../sdk/validation.ts"
import { isId } from "../packages/format.ts"
import { ensure } from "../packages/errors.ts"

export function route(
  input: unknown,
  query?: Record<string, string>,
): RunRequest | { op: "interactive"; id: string } | { op: "manage" } {
  if (input != null) {
    ensure(
      record(input) &&
        exact(input, ["schema", "id", "input", "op"]) &&
        input.schema === 2 &&
        input.op === "run" &&
        isId(input.id) &&
        dictionary(input.input),
      "INVALID_INPUT",
    )
    return { schema: 2, op: "run", id: input.id, input: input.input }
  }
  if (!query || !Object.keys(query).length) return { op: "manage" }
  ensure(exact(query, ["cutz"]) && isId(query.cutz), "INVALID_INPUT")
  return { op: "interactive", id: query.cutz }
}
