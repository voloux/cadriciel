import type { ToolExecutionError } from "./tool_execution_error.js";

export interface ToolExecutionResult {
  readonly ok: boolean;
  readonly toolId: string;
  readonly callId: string;
  readonly idempotencyKey?: string;
  readonly output?: unknown;
  readonly error?: ToolExecutionError;
  readonly durationMs: number;
}
