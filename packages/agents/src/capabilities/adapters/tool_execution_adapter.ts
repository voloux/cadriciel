import type { ToolExecutionContext } from "../types/tool_execution_context.js";

export interface ToolExecutionAdapter {
  readonly kind: "internal-rpc" | "openapi" | "sandbox-function" | "mcp";
  readonly execute: (ctx: ToolExecutionContext) => Promise<unknown>;
}
