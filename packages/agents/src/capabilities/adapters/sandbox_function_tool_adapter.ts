import type { SandboxManager } from "../sandbox/sandbox_manager.js";
import type { ToolExecutionContext } from "../types/tool_execution_context.js";
import type { ToolExecutionAdapter } from "./tool_execution_adapter.js";

export class SandboxFunctionToolAdapter implements ToolExecutionAdapter {
  readonly kind = "sandbox-function" as const;
  readonly #sandboxManager: SandboxManager;

  constructor(sandboxManager: SandboxManager) {
    this.#sandboxManager = sandboxManager;
  }

  async execute(ctx: ToolExecutionContext): Promise<unknown> {
    await Promise.resolve();
    const sbxRes = this.#sandboxManager.acquireSandbox({
      tenantId: ctx.tenantId,
      runId: ctx.runId,
      computeIsolation: "firecracker-microvm",
    });
    if (!sbxRes.ok) {
      throw new Error(sbxRes.error.message);
    }
    const command =
      typeof ctx.arguments["command"] === "string"
        ? ctx.arguments["command"]
        : `tool:${ctx.tool.id}`;
    const execRes = this.#sandboxManager.executeCommand({
      sandboxId: sbxRes.value.sandboxId,
      command,
      args: ctx.arguments,
    });
    if (!execRes.ok) {
      throw new Error(execRes.error.message);
    }
    return {
      sandboxId: sbxRes.value.sandboxId,
      computeIsolation: sbxRes.value.computeIsolation,
      ...execRes.value,
    };
  }
}
