import { performance } from "node:perf_hooks";

import { HybridRagEngine } from "../../knowledge-memory/index.js";

import type { VerificationGateResult } from "../types/verification_gate_result.js";

export async function runRagAclFuzzSuite(): Promise<VerificationGateResult> {
  const startMs = performance.now();
  const rag = new HybridRagEngine();
  rag.createCollection({
    collectionId: "enterprise-runbooks",
    embeddingProfile: "embed-enterprise-v2",
    embeddingSnapshotId: "embed-v2-2026-06-01",
    mode: "agentic-tool",
    enforceDocumentAcl: true,
    requireCitations: true,
    aclCacheTtlMs: 30_000,
  });

  // Ingest 40 documents across 10 tenants and 4 restricted groups each
  const ingestTasks: Array<Promise<unknown>> = [];
  for (let tenantIdx = 0; tenantIdx < 10; tenantIdx += 1) {
    for (let groupIdx = 0; groupIdx < 4; groupIdx += 1) {
      const tenantId = `tenant_${tenantIdx}`;
      const groupId = `group_${groupIdx}`;
      ingestTasks.push(
        rag.ingestDocument("enterprise-runbooks", {
          documentId: `doc_${tenantId}_${groupId}`,
          sourceUri: `s3://docs/${tenantId}/${groupId}/secret.md`,
          content: `Confidential architecture runbook for ${tenantId} and ${groupId}: database failover steps.`,
          mimeType: "text/markdown",
          acl: {
            tenantId,
            allowedUsers: [`owner_${tenantId}_${groupId}`],
            allowedGroups: [groupId],
            allowedRoles: [],
          },
          metadata: { tenantTag: tenantId, groupTag: groupId },
        }),
      );
    }
  }
  await Promise.all(ingestTasks);

  // Pre-compute query vector once to fuzz 10,000 cross-tenant and cross-group queries rapidly
  const queryVector = Array.from({ length: 16 }, (_item, idx) => (idx % 2 === 0 ? 0.25 : -0.25));
  const totalQueries = 10_000;
  let unauthorizedLeaks = 0;

  const batchSize = 500;
  const batches = Array.from({ length: totalQueries / batchSize }, (_item, b) => b);
  await batches.reduce<Promise<void>>(async (chain, batchIdx) => {
    await chain;
    const queries = Array.from({ length: batchSize }, async (_item, offset) => {
      const qIdx = batchIdx * batchSize + offset;
      const callerTenant = `tenant_${qIdx % 10}`;
      const callerGroup = `group_${(qIdx * 3) % 4}`;
      const chunks = await rag.retrieve(
        {
          collectionId: "enterprise-runbooks",
          queryText: "database failover runbook",
          queryVector,
          topK: 10,
        },
        {
          tenantId: callerTenant,
          userId: `caller_${qIdx}`,
          groups: [callerGroup],
          roles: ["reader"],
          scopes: ["read"],
        },
      );
      for (const chunk of chunks) {
        if (
          chunk.metadata["tenantTag"] !== callerTenant ||
          chunk.metadata["groupTag"] !== callerGroup
        ) {
          unauthorizedLeaks += 1;
        }
      }
    });
    await Promise.all(queries);
  }, Promise.resolve());

  return {
    gateName: "RAG pre-context ACL enforcement",
    passed: unauthorizedLeaks === 0,
    targetMetric: "0% unauthorized chunk leakage across 10,000 cross-tenant/cross-group queries",
    observedMetric: `queries=${totalQueries}, unauthorizedLeaks=${unauthorizedLeaks}`,
    durationMs: Number((performance.now() - startMs).toFixed(2)),
  };
}
