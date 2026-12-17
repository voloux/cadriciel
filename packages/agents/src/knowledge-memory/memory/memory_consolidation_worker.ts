import { ContentGuardrailPipeline } from "../../security-compliance/index.js";

import type { ProvenanceMemoryRecord } from "../../contracts/index.js";

export class MemoryConsolidationWorker {
  readonly #guardrails: ContentGuardrailPipeline;
  readonly #pendingQueue: Array<{
    readonly runId: string;
    readonly tenantId: string;
    readonly workspaceId?: string;
    readonly userId?: string;
    readonly agentId?: string;
    readonly namespace: string;
    readonly candidateFacts: ReadonlyArray<{
      readonly tier: "episodic" | "semantic";
      readonly entityKey?: string;
      readonly content: string;
      readonly sourceType: "conversation" | "tool_output" | "consolidation";
      readonly confidenceScore: number;
    }>;
  }> = [];

  constructor(guardrails: ContentGuardrailPipeline = new ContentGuardrailPipeline()) {
    this.#guardrails = guardrails;
  }

  enqueue(job: {
    readonly runId: string;
    readonly tenantId: string;
    readonly workspaceId?: string;
    readonly userId?: string;
    readonly agentId?: string;
    readonly namespace: string;
    readonly candidateFacts: ReadonlyArray<{
      readonly tier: "episodic" | "semantic";
      readonly entityKey?: string;
      readonly content: string;
      readonly sourceType: "conversation" | "tool_output" | "consolidation";
      readonly confidenceScore: number;
    }>;
  }): void {
    this.#pendingQueue.push(job);
  }

  getPendingCount(): number {
    return this.#pendingQueue.length;
  }

  async drain(
    commitRecord: (record: {
      readonly tier: "episodic" | "semantic";
      readonly tenantId: string;
      readonly workspaceId?: string;
      readonly userId?: string;
      readonly agentId?: string;
      readonly namespace: string;
      readonly entityKey?: string;
      readonly content: string;
      readonly originRunId: string;
      readonly sourceType: "conversation" | "tool_output" | "consolidation";
      readonly confidenceScore: number;
    }) => ProvenanceMemoryRecord,
  ): Promise<{ readonly committed: number; readonly blockedPoisoning: number }> {
    await Promise.resolve();
    let committed = 0;
    let blockedPoisoning = 0;

    while (this.#pendingQueue.length > 0) {
      const job = this.#pendingQueue.shift();
      if (job === undefined) {
        break;
      }
      for (const candidate of job.candidateFacts) {
        const scan = this.#guardrails.scanText(candidate.content, {
          detectPromptInjection: true,
          detectSecrets: true,
          redactPii: true,
        });
        if (scan.blocked) {
          blockedPoisoning += 1;
          continue;
        }
        commitRecord({
          tier: candidate.tier,
          tenantId: job.tenantId,
          ...(job.workspaceId !== undefined ? { workspaceId: job.workspaceId } : {}),
          ...(job.userId !== undefined ? { userId: job.userId } : {}),
          ...(job.agentId !== undefined ? { agentId: job.agentId } : {}),
          namespace: job.namespace,
          ...(candidate.entityKey !== undefined ? { entityKey: candidate.entityKey } : {}),
          content: scan.sanitizedText,
          originRunId: job.runId,
          sourceType: candidate.sourceType,
          confidenceScore: candidate.confidenceScore,
        });
        committed += 1;
      }
    }

    return { committed, blockedPoisoning };
  }
}
