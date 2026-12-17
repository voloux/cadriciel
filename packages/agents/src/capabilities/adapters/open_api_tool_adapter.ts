import type { ToolExecutionContext } from "../types/tool_execution_context.js";
import type { ToolExecutionAdapter } from "./tool_execution_adapter.js";

export class OpenApiToolAdapter implements ToolExecutionAdapter {
  readonly kind = "openapi" as const;
  readonly #operations = new Map<
    string,
    { readonly method: "GET" | "POST" | "PUT" | "DELETE"; readonly url: string }
  >();
  readonly #fetchImpl: typeof fetch;

  constructor(fetchImpl: typeof fetch = globalThis.fetch) {
    this.#fetchImpl = fetchImpl;
  }

  registerOperation(
    toolId: string,
    spec: { readonly method: "GET" | "POST" | "PUT" | "DELETE"; readonly url: string },
  ): void {
    this.#operations.set(toolId, spec);
  }

  async execute(ctx: ToolExecutionContext): Promise<unknown> {
    const op = this.#operations.get(ctx.tool.id);
    if (op === undefined) {
      throw new Error(`No OpenAPI operation registered for tool "${ctx.tool.id}".`);
    }
    const headers: Record<string, string> = {
      "content-type": "application/json",
      ...(ctx.credential !== undefined ? { authorization: `Bearer ${ctx.credential}` } : {}),
      ...(ctx.idempotencyKey !== undefined ? { "idempotency-key": ctx.idempotencyKey } : {}),
    };
    const response = await this.#fetchImpl(op.url, {
      method: op.method,
      headers,
      ...(op.method !== "GET" ? { body: JSON.stringify(ctx.arguments) } : {}),
      signal: ctx.signal,
    });
    if (!response.ok) {
      const error = new Error(`OpenAPI tool "${ctx.tool.id}" failed with HTTP ${response.status}.`);
      Object.assign(error, { httpStatus: response.status });
      throw error;
    }
    const parsed: unknown = await response.json();
    return parsed;
  }
}
