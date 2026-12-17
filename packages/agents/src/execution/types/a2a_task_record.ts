import type { HandoffEnvelope } from "../../contracts/index.js";

export interface A2aTaskRecord {
  readonly taskId: string;
  readonly contextId: string;
  readonly targetAgentId: string;
  readonly envelope: HandoffEnvelope;
  readonly status: "submitted" | "working" | "input-required" | "completed" | "canceled" | "failed";
  readonly artifacts: ReadonlyArray<{
    readonly uri: string;
    readonly mimeType: string;
    readonly content: unknown;
  }>;
  readonly createdAtMs: number;
  readonly updatedAtMs: number;
}
