import { SystemClock } from "../../contracts/index.js";
import { HybridRagEngine } from "../rag/hybrid_rag_engine.js";
import { MemoryConsolidationWorker } from "./memory_consolidation_worker.js";
import { ProceduralMemoryRegistry } from "./procedural_memory_registry.js";
import { WorkingMemoryManager } from "./working_memory_manager.js";

import type {
  CallerPrincipal,
  CitedChunk,
  ClockPort,
  MemoryAndRagFabric,
  MemoryQuery,
  ProvenanceMemoryRecord,
  RagQuery,
} from "../../contracts/index.js";
import type { ErasureReceipt } from "../types/erasure_receipt.js";

export class EnterpriseMemoryFabric implements MemoryAndRagFabric {
  readonly #records: ProvenanceMemoryRecord[] = [];
  readonly #working: WorkingMemoryManager;
  readonly #procedural: ProceduralMemoryRegistry;
  readonly #consolidation: MemoryConsolidationWorker;
  readonly #rag: HybridRagEngine;
  readonly #clock: ClockPort;
  readonly #pendingConsolidations: Array<{ readonly runId: string; readonly tenantId: string }> =
    [];
  #recordSeq = 0;

  constructor(options?: {
    readonly working?: WorkingMemoryManager;
    readonly procedural?: ProceduralMemoryRegistry;
    readonly consolidation?: MemoryConsolidationWorker;
    readonly rag?: HybridRagEngine;
    readonly clock?: ClockPort;
  }) {
    this.#working = options?.working ?? new WorkingMemoryManager();
    this.#procedural = options?.procedural ?? new ProceduralMemoryRegistry(options?.clock);
    this.#consolidation = options?.consolidation ?? new MemoryConsolidationWorker();
    this.#rag = options?.rag ?? new HybridRagEngine({ clock: options?.clock ?? new SystemClock() });
    this.#clock = options?.clock ?? new SystemClock();
  }

  get working(): WorkingMemoryManager {
    return this.#working;
  }

  get procedural(): ProceduralMemoryRegistry {
    return this.#procedural;
  }

  get consolidation(): MemoryConsolidationWorker {
    return this.#consolidation;
  }

  get rag(): HybridRagEngine {
    return this.#rag;
  }

  writeFact(input: {
    readonly tier: "episodic" | "semantic";
    readonly tenantId: string;
    readonly workspaceId?: string;
    readonly userId?: string;
    readonly agentId?: string;
    readonly namespace?: string;
    readonly entityKey?: string;
    readonly content: string;
    readonly originRunId: string;
    readonly sourceType: "conversation" | "tool_output" | "consolidation";
    readonly confidenceScore: number;
    readonly ttlDays?: number;
  }): ProvenanceMemoryRecord {
    const nowIso = this.#clock.nowIso();
    const nowMs = this.#clock.nowMs();
    this.#recordSeq += 1;
    const newId = `mem_${String(this.#recordSeq).padStart(6, "0")}`;

    if (input.tier === "semantic" && input.entityKey !== undefined) {
      for (let idx = 0; idx < this.#records.length; idx += 1) {
        const existing = this.#records[idx];
        if (
          existing?.tier === "semantic" &&
          existing.tenantId === input.tenantId &&
          existing.entityKey === input.entityKey &&
          existing.validTo === undefined
        ) {
          this.#records[idx] = { ...existing, validTo: nowIso, supersededById: newId };
        }
      }
    }

    const ttlExpiresAt =
      input.ttlDays !== undefined
        ? new Date(nowMs + input.ttlDays * 86_400_000).toISOString()
        : undefined;

    const record: ProvenanceMemoryRecord = {
      id: newId,
      tier: input.tier,
      tenantId: input.tenantId,
      ...(input.workspaceId !== undefined ? { workspaceId: input.workspaceId } : {}),
      ...(input.userId !== undefined ? { userId: input.userId } : {}),
      ...(input.agentId !== undefined ? { agentId: input.agentId } : {}),
      ...(input.namespace !== undefined ? { namespace: input.namespace } : {}),
      ...(input.entityKey !== undefined ? { entityKey: input.entityKey } : {}),
      content: input.content,
      originRunId: input.originRunId,
      sourceType: input.sourceType,
      confidenceScore: input.confidenceScore,
      validFrom: nowIso,
      recordedAt: nowIso,
      ...(ttlExpiresAt !== undefined ? { ttlExpiresAt } : {}),
    };
    this.#records.push(record);
    return record;
  }

  async recallMemory(query: MemoryQuery): Promise<readonly ProvenanceMemoryRecord[]> {
    await Promise.resolve();
    const asOfMs = query.asOfEpochMs ?? this.#clock.nowMs();
    const includeSuperseded = query.includeSuperseded ?? false;
    const lowerQuery = query.textQuery?.toLowerCase();

    const filtered = this.#records.filter((record) => {
      if (record.tenantId !== query.tenantId) {
        return false;
      }
      if (query.workspaceId !== undefined && record.workspaceId !== query.workspaceId) {
        return false;
      }
      if (query.userId !== undefined && record.userId !== query.userId) {
        return false;
      }
      if (query.agentId !== undefined && record.agentId !== query.agentId) {
        return false;
      }
      if (query.namespace !== undefined && record.namespace !== query.namespace) {
        return false;
      }
      if (query.tiers !== undefined && !query.tiers.includes(record.tier)) {
        return false;
      }
      if (record.ttlExpiresAt !== undefined && Date.parse(record.ttlExpiresAt) <= asOfMs) {
        return false;
      }
      if (
        !includeSuperseded &&
        record.validTo !== undefined &&
        Date.parse(record.validTo) <= asOfMs
      ) {
        return false;
      }
      if (lowerQuery !== undefined && !record.content.toLowerCase().includes(lowerQuery)) {
        return false;
      }
      return true;
    });

    const limit = query.limit ?? 50;
    return filtered.slice(0, limit);
  }

  async enqueueConsolidation(runId: string, tenantId: string): Promise<void> {
    await Promise.resolve();
    this.#pendingConsolidations.push({ runId, tenantId });
  }

  getEnqueuedConsolidations(): ReadonlyArray<{
    readonly runId: string;
    readonly tenantId: string;
  }> {
    return [...this.#pendingConsolidations];
  }

  async retrieveGrounded(
    query: RagQuery,
    callerPrincipal: CallerPrincipal,
  ): Promise<readonly CitedChunk[]> {
    const chunks = await this.#rag.retrieve(query, callerPrincipal);
    return chunks;
  }

  eraseByTenantOrUser(tenantId: string, userId?: string): ErasureReceipt {
    let erasedEpisodicCount = 0;
    let erasedSemanticCount = 0;
    const remaining: ProvenanceMemoryRecord[] = [];

    for (const record of this.#records) {
      const matchesTenant = record.tenantId === tenantId;
      const matchesUser = userId === undefined || record.userId === userId;
      if (matchesTenant && matchesUser) {
        if (record.tier === "episodic") {
          erasedEpisodicCount += 1;
        } else if (record.tier === "semantic") {
          erasedSemanticCount += 1;
        }
      } else {
        remaining.push(record);
      }
    }

    this.#records.length = 0;
    this.#records.push(...remaining);
    const erasedScratchpadCount = this.#working.eraseScratchpad(tenantId, userId);

    return {
      tenantId,
      ...(userId !== undefined ? { userId } : {}),
      erasedEpisodicCount,
      erasedSemanticCount,
      erasedScratchpadCount,
      completedAtIso: this.#clock.nowIso(),
    };
  }
}
