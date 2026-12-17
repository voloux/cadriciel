import { performance } from "node:perf_hooks";

import { MockModelProviderAdapter, NormalizedModelGateway } from "../../model-gateway/index.js";

import type { FailoverEvent } from "../../model-gateway/index.js";
import type { VerificationGateResult } from "../types/verification_gate_result.js";

export async function runGatewayLatencyFailoverSuite(): Promise<VerificationGateResult> {
  const startMs = performance.now();
  const failovers: FailoverEvent[] = [];
  const gateway = new NormalizedModelGateway({
    onFailover: (event) => {
      failovers.push(event);
    },
  });

  const primary = new MockModelProviderAdapter({
    providerId: "primary-llm",
    modelFamily: "family-a",
  });
  const backup = new MockModelProviderAdapter({
    providerId: "backup-llm",
    modelFamily: "family-b",
  });
  gateway.registerAdapter(primary);
  gateway.registerAdapter(backup);

  const pricing = {
    inputPerMillionUsd: 1,
    cachedInputPerMillionUsd: 0.25,
    reasoningPerMillionUsd: 2,
    audioPerMillionUsd: 2,
    outputPerMillionUsd: 3,
  };
  gateway.profiles.registerProfile("reasoning-frontier", [
    {
      endpointId: "ep-primary",
      providerId: "primary-llm",
      modelFamily: "family-a",
      snapshotId: "model-a-2026-06-15",
      region: "us-central1",
      zdrCertified: true,
      supportsReasoning: true,
      supportsPromptCaching: true,
      supportsBatch: true,
      supportedExtensions: ["a_only"],
      pricing,
    },
    {
      endpointId: "ep-backup",
      providerId: "backup-llm",
      modelFamily: "family-b",
      snapshotId: "model-b-2026-07-01",
      region: "us-east4",
      zdrCertified: true,
      supportsReasoning: true,
      supportsPromptCaching: true,
      supportsBatch: true,
      supportedExtensions: [],
      pricing,
    },
  ]);

  // Warm up JIT and measure per-request gateway overhead sequentially across 200 synthetic calls
  const indices = Array.from({ length: 200 }, (_item, idx) => idx);
  const samples = await indices.reduce<Promise<number[]>>(async (accPromise, idx) => {
    const acc = await accPromise;
    const t0 = performance.now();
    const ctrl = new AbortController();
    for await (const _chunk of gateway.invoke(
      {
        runId: `bench_${idx}`,
        tenantId: "tenant-bench",
        capabilityProfile: "reasoning-frontier",
        messages: [{ role: "user", content: [{ type: "text", text: "ping" }] }],
        maxCostRemainingUsd: 1,
      },
      ctrl.signal,
    )) {
      // consume stream
    }
    acc.push(performance.now() - t0);
    return acc;
  }, Promise.resolve([]));

  const sorted = samples.toSorted((a, b) => a - b);
  const p95OverheadMs = sorted[Math.floor(sorted.length * 0.95)] ?? 0;

  // Fault-injection failover test (HTTP 503 mid-stream drop)
  primary.setFault({ midStream: true });
  const foStart = performance.now();
  let backupSucceeded = false;
  const ctrl = new AbortController();
  for await (const chunk of gateway.invoke(
    {
      runId: "failover_run",
      tenantId: "tenant-bench",
      capabilityProfile: "reasoning-frontier",
      messages: [
        {
          role: "assistant",
          content: [
            {
              type: "thinking",
              summary: "prior step",
              thinkingSignature: "sig_family_a",
              providerFamily: "family-a",
            },
          ],
        },
        { role: "user", content: [{ type: "text", text: "continue" }] },
      ],
      providerExtensions: { a_only: true },
      maxCostRemainingUsd: 1,
    },
    ctrl.signal,
  )) {
    if (chunk.type === "text_delta" && chunk.providerId === "backup-llm") {
      backupSucceeded = true;
    }
  }
  const failoverMs = performance.now() - foStart;
  const firstFailover = failovers[0];

  const passed =
    p95OverheadMs <= 15 &&
    backupSucceeded &&
    failoverMs <= 500 &&
    firstFailover !== undefined &&
    firstFailover.strippedThinkingSignatures &&
    firstFailover.strippedExtensions.includes("a_only");

  return {
    gateName: "Model Gateway proxy latency and failover",
    passed,
    targetMetric: "p95 overhead <= 15 ms; failover <= 500 ms with signature/extension stripping",
    observedMetric: `p95=${p95OverheadMs.toFixed(2)}ms, failover=${failoverMs.toFixed(2)}ms, backupSucceeded=${backupSucceeded}`,
    durationMs: Number((performance.now() - startMs).toFixed(2)),
  };
}
