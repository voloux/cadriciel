import type { ToolDescriptor } from "../../contracts/index.js";

export interface ToolExecutionContext {
  readonly runId: string;
  readonly tenantId: string;
  readonly actorNhi: string;
  readonly subjectUserId?: string;
  readonly callId: string;
  readonly idempotencyKey?: string;
  readonly tool: ToolDescriptor;
  readonly arguments: Readonly<Record<string, unknown>>;
  readonly credential?: string;
  readonly signal: AbortSignal;
}
