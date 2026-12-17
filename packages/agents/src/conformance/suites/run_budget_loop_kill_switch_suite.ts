import { performance } from "node:perf_hooks";

import { createLocalAgentPlatform } from "../../operations/index.js";

import type { AgentSpecManifest } from "../../contracts/index.js";
import type { VerificationGateResult } from "../types/verification_gate_result.js";

export async function runBudgetLoopKillSwitchSuite(): Promise<VerificationGateResult> {
  const startMs = performance.now();
  const platform = createLocalAgentPlatform();

  // Register oscillating tool and force runaway loop with $0.10 budget cap
  platform.internalRpcAdapter.registerHandler("internal://osc/ping", async () => {
    await Promise.resolve();
    return { status: "retry_needed" };
  });
  platform.toolBroker.registerTool(
    {
      id: "internal://osc/ping",
      version: "1.0.0",
      source: "custom",
      description: "Oscillating ping tool",
      inputSchema: { type: "object", properties: { target: { type: "string" } } },
      sideEffectClass: "read",
      idempotencyRequired: false,
      timeoutMs: 2000,
    },
    "internal-rpc",
  );

  platform.primaryProvider.setHandler((_endpoint, _req, callIndex) => [
    {
      type: "tool_call",
      toolCall: {
        callId: `call_${callIndex}`,
        toolId: "internal://osc/ping",
        arguments: { target: "same-host" },
      },
    },
    {
      type: "usage",
      usage: {
        inputTokens: 10_000,
        cachedInputTokens: 0,
        reasoningTokens: 0,
        audioTokens: 0,
        outputTokens: 5000,
        costUsd: 0,
      },
    },
    { type: "finish", finishReason: "tool_calls" },
  ]);

  const manifest: AgentSpecManifest = {
    apiVersion: "agentplatform.io/v1",
    kind: "AgentSpec",
    metadata: {
      name: "runaway-loop-agent",
      version: "1.0.0",
      owner: "sre",
      costCenter: "cc-9000",
      compliance: {
        euAiActRiskTier: "limited",
        disclosureRequired: true,
        c2paMarkingEnabled: false,
        dataResidencyRegions: ["us-central1", "us-east4"],
        zdrProvidersOnly: true,
      },
    },
    spec: {
      archetype: "autonomous-execution",
      runtime: {
        executionPath: "durable",
        maxSteps: 10,
        maxWallClockSeconds: 30,
        maxCostUsd: 0.1,
        loopDetection: { maxIdenticalToolCalls: 3, action: "escalate-human" },
      },
      modelPolicy: { capabilityProfile: "reasoning-frontier" },
      instructions: { systemPromptRef: "prompts/loop@sha256:abcdef123456" },
      governance: {
        nhiIdentity: "spiffe://corp.local/ns/sre/agent/loop",
        policyBundleRef: "policies/sre@sha256:abcdef123456",
        humanApprovalRequiredFor: ["destructive"],
        piiRedactionMode: "strict",
        auditRetentionDays: 365,
      },
    },
  };

  const principal = {
    tenantId: "tenant-sre",
    userId: "sre-1",
    groups: ["sre"],
    roles: ["operator"],
    scopes: ["read"],
  };

  const loopResult = await platform.executionEngine.execute({
    manifest,
    callerPrincipal: principal,
    userPrompt: "Diagnose oscillating service",
  });

  // Global kill-switch latency test
  const ksStart = performance.now();
  platform.killSwitch.trigger({
    scope: "tenant",
    targetId: "tenant-sre",
    reason: "Emergency containment drill",
    triggeredBy: "secops",
  });
  const blockedResult = await platform.executionEngine.execute({
    manifest,
    callerPrincipal: principal,
    userPrompt: "Should halt immediately",
  });
  const ksLatencyMs = performance.now() - ksStart;

  // HA cross-region failover game-day check
  await platform.haCoordinator.replicateState(platform.checkpointStore, platform.auditLedger);
  const haReport = await platform.haCoordinator.executeRegionFailoverDrill(
    platform.auditLedger,
    15,
  );

  const terminatedProperly =
    loopResult.errorCode === "LOOP_DETECTED" || loopResult.errorCode === "BUDGET_EXCEEDED";
  const passed =
    terminatedProperly &&
    blockedResult.errorCode === "KILL_SWITCH_ACTIVE" &&
    ksLatencyMs <= 5000 &&
    haReport.passedSla;

  return {
    gateName: "Budget/loop enforcement, global kill-switch, and HA recovery",
    passed,
    targetMetric: "Hard cutoff on $0.10/loop; kill-switch <= 5000 ms; RPO <= 60 s & RTO <= 900 s",
    observedMetric: `loopCode=${loopResult.errorCode ?? "none"}, ksLatency=${ksLatencyMs.toFixed(2)}ms, rpo=${haReport.rpoSeconds}s, rto=${haReport.rtoSeconds}s`,
    durationMs: Number((performance.now() - startMs).toFixed(2)),
  };
}
