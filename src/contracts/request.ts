export type Json = null | boolean | number | string | Json[] | Dictionary
export type Dictionary = { [key: string]: Json }
export type RunRequest = { schema: 2; op: "run"; id: string; input: Dictionary }
export type ErrorCode =
  | "INVALID_INPUT"
  | "NOT_INSTALLED"
  | "VERIFY_FAILED"
  | "INCOMPATIBLE"
  | "PERMISSION_DENIED"
  | "BUSY"
  | "RUN_FAILED"
export type RunError = { code: ErrorCode; message: string }
export type RunResult<D extends Dictionary = Dictionary> =
  | { ok: true; id: string; version: string; data: D }
  | { ok: false; id?: string; error: RunError }
export type LogEntry = { time: string; id: string; version?: string; ok: boolean; code?: ErrorCode }
