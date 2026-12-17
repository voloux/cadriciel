import type { McpGateway } from "../mcp/mcp_gateway.js";
import type { ToolExecutionContext } from "../types/tool_execution_context.js";
import type { ToolExecutionAdapter } from "./tool_execution_adapter.js";

export class McpToolAdapter implements ToolExecutionAdapter {
  readonly kind = "mcp" as const;
  readonly #gateway: McpGateway;

  constructor(gateway: McpGateway) {
    this.#gateway = gateway;
  }

  async execute(ctx: ToolExecutionContext): Promise<unknown> {
    const stripped = ctx.tool.id.replace(/^mcp:\/\//, "");
    const slashIdx = stripped.indexOf("/");
    if (slashIdx === -1) {
      throw new Error(`Invalid MCP tool identifier "${ctx.tool.id}".`);
    }
    const serverName = stripped.slice(0, slashIdx);
    const toolName = stripped.slice(slashIdx + 1);

    const res = await this.#gateway.invokeTool({
      serverName,
      toolName,
      args: ctx.arguments,
      actorNhi: ctx.actorNhi,
      ...(ctx.subjectUserId !== undefined ? { subjectUserId: ctx.subjectUserId } : {}),
    });
    if (!res.ok) {
      const error = new Error(res.error.message);
      Object.assign(error, {
        category:
          res.error.code === "PERMISSION_DENIED" || res.error.code === "SCHEMA_DRIFT_QUARANTINED"
            ? "PERMISSION_DENIED"
            : "FATAL_BUSINESS_ERROR",
      });
      throw error;
    }
    return res.value;
  }
}
