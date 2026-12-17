import type { ToolExecutionContext } from "../types/tool_execution_context.js";
import type { ToolExecutionAdapter } from "./tool_execution_adapter.js";

export class InternalRpcToolAdapter implements ToolExecutionAdapter {
  readonly kind = "internal-rpc" as const;
  readonly #handlers = new Map<string, (ctx: ToolExecutionContext) => Promise<unknown>>();

  registerHandler(toolId: string, handler: (ctx: ToolExecutionContext) => Promise<unknown>): void {
    this.#handlers.set(toolId, handler);
  }

  async execute(ctx: ToolExecutionContext): Promise<unknown> {
    const handler = this.#handlers.get(ctx.tool.id);
    if (handler === undefined) {
      throw new Error(`No internal RPC handler registered for tool "${ctx.tool.id}".`);
    }
    const output = await handler(ctx);
    return output;
  }
}
