import type { SideEffectClass } from "./side_effect_class.js";

export interface ToolDescriptor {
  readonly id: string;
  readonly version: string;
  readonly source: "custom" | "mcp" | "rag" | "a2a";
  readonly description: string;
  readonly inputSchema: Readonly<Record<string, unknown>>;
  readonly outputSchema?: Readonly<Record<string, unknown>>;
  readonly sideEffectClass: SideEffectClass;
  readonly idempotencyRequired: boolean;
  readonly nonIdempotentWrite?: boolean;
  readonly retryable?: boolean;
  readonly authMode?: "workload-identity" | "per-user-oauth" | "none";
  readonly timeoutMs: number;
  readonly pinnedSchemaSha256?: string;
}
