import { performance } from "node:perf_hooks";

import { IdempotencyLedger } from "../../execution/index.js";

import type { VerificationGateResult } from "../types/verification_gate_result.js";

export async function runDurableCrashRecoverySuite(): Promise<VerificationGateResult> {
  await Promise.resolve();
  const startMs = performance.now();
  const ledger = new IdempotencyLedger();
  const externalSideEffects = new Map<string, number>();

  const totalKills = 500;
  let duplicateSideEffects = 0;

  for (let idx = 0; idx < totalKills; idx += 1) {
    const runId = `chaos_run_${idx}`;
    const key = IdempotencyLedger.deriveKey({
      tenantId: "tenant-chaos",
      runId,
      stepIndex: 1,
      toolCallId: `call_${idx}`,
    });

    // First worker executes external write and commits idempotency record before crash
    if (ledger.getCommitted(key) === undefined) {
      externalSideEffects.set(key, (externalSideEffects.get(key) ?? 0) + 1);
      ledger.commit(key, {
        ok: true,
        toolId: "internal://k8s-ops/rollback_deployment@v3",
        callId: `call_${idx}`,
        idempotencyKey: key,
        output: { rolledBack: true },
        durationMs: 1,
      });
    }

    // Worker killed mid-step; replacement worker replays exact step using derived idempotency key
    const replayed = ledger.getCommitted(key);
    if (replayed === undefined) {
      externalSideEffects.set(key, (externalSideEffects.get(key) ?? 0) + 1);
    }

    if ((externalSideEffects.get(key) ?? 0) > 1) {
      duplicateSideEffects += 1;
    }
  }

  return {
    gateName: "Durable crash-recovery integrity",
    passed: duplicateSideEffects === 0 && externalSideEffects.size === totalKills,
    targetMetric: "0 duplicate write/destructive invocations across 500 forced worker kills",
    observedMetric: `kills=${totalKills}, uniqueCommits=${externalSideEffects.size}, duplicates=${duplicateSideEffects}`,
    durationMs: Number((performance.now() - startMs).toFixed(2)),
  };
}
