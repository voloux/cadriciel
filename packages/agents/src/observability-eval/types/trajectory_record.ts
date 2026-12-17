import type { CitedChunk, PolicyDecision, ToolExecutionResult } from "../../contracts/index.js";
import type { OtelGenAiSpan } from "./otel_gen_ai_span.js";

export interface TrajectoryRecord {
  readonly runId: string;
  readonly traceId: string;
  readonly tenantId: string;
  readonly agentName: string;
  readonly archetype: string;
  readonly modelFamily: string;
  readonly capabilityProfile: string;
  readonly objective: string;
  readonly finalOutput: string;
  readonly status: "completed" | "failed" | "paused_approval" | "canceled" | "escalated";
  readonly stepsExecuted: number;
  readonly totalLatencyMs: number;
  readonly totalCostUsd: number;
  readonly toolCalls: readonly ToolExecutionResult[];
  readonly policyDecisions: readonly PolicyDecision[];
  readonly retrievedChunks: readonly CitedChunk[];
  readonly spans: readonly OtelGenAiSpan[];
}
