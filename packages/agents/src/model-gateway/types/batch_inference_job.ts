import type { InferenceChunk, InferenceRequest } from "../../contracts/index.js";

export interface BatchInferenceJob {
  readonly jobId: string;
  readonly tenantId: string;
  readonly profile: string;
  readonly status: "queued" | "running" | "completed" | "failed";
  readonly requests: readonly InferenceRequest[];
  readonly discountFactor: number;
  readonly results?: ReadonlyArray<readonly InferenceChunk[]>;
  readonly totalCostUsd?: number;
  readonly createdAtMs: number;
  readonly completedAtMs?: number;
}
