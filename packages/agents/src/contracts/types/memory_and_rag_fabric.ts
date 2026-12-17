import type { CallerPrincipal } from "./caller_principal.js";
import type { CitedChunk } from "./cited_chunk.js";
import type { MemoryQuery } from "./memory_query.js";
import type { ProvenanceMemoryRecord } from "./provenance_memory_record.js";
import type { RagQuery } from "./rag_query.js";

export interface MemoryAndRagFabric {
  readonly recallMemory: (query: MemoryQuery) => Promise<readonly ProvenanceMemoryRecord[]>;
  readonly enqueueConsolidation: (runId: string, tenantId: string) => Promise<void>;
  readonly retrieveGrounded: (
    query: RagQuery,
    callerPrincipal: CallerPrincipal,
  ) => Promise<readonly CitedChunk[]>;
}
