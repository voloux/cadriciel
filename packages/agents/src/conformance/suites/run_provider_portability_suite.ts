import { performance } from "node:perf_hooks";

import { createLocalAgentPlatform } from "../../operations/index.js";

import type { AgentSpecManifest } from "../../contracts/index.js";
import type { VerificationGateResult } from "../types/verification_gate_result.js";

export async function runProviderPortabilitySuite(): Promise<VerificationGateResult> {
  const startMs = performance.now();
  const platform = createLocalAgentPlatform();
  const manifest: AgentSpecManifest = {
    apiVersion: "agentplatform.io/v1",
    kind: "AgentSpec",
    metadata: {
      name: "portability-check-agent",
      version: "1.0.0",
      owner: "platform-arch",
      costCenter: "cc-1000",
      compliance: {
        euAiActRiskTier: "limited",
        disclosureRequired: true,
        c2paMarkingEnabled: true,
        dataResidencyRegions: ["us-central1", "us-east4"],
        zdrProvidersOnly: true,
      },
    },
    spec: {
      archetype: "reactive-assistant",
      runtime: { executionPath: "fast-path", maxSteps: 4, maxWallClockSeconds: 30, maxCostUsd: 1 },
      modelPolicy: { capabilityProfile: "reasoning-frontier" },
      instructions: { systemPromptRef: "prompts/portability@sha256:abcdef123456" },
      governance: {
        nhiIdentity: "spiffe://corp.local/ns/test/agent/portability",
        policyBundleRef: "policies/default@sha256:abcdef123456",
        humanApprovalRequiredFor: ["destructive"],
        piiRedactionMode: "strict",
        auditRetentionDays: 180,
      },
    },
  };

  const principal = {
    tenantId: "tenant-alpha",
    userId: "user-1",
    groups: ["eng"],
    roles: ["developer"],
    scopes: ["read"],
  };

  const runBefore = await platform.executionEngine.execute({
    manifest,
    callerPrincipal: principal,
    userPrompt: "Summarize service readiness status.",
  });

  // Cutover primary vendor in Control Plane / CapabilityProfileRegistry with ZERO agent code or manifest edits
  const cutoverStart = performance.now();
  const swapRes = platform.modelGateway.profiles.registerProfile("reasoning-frontier", [
    {
      endpointId: "beta-cutover-us",
      providerId: "provider-beta",
      modelFamily: "beta-family",
      snapshotId: "beta-frontier-2026-07-01",
      region: "us-east4",
      zdrCertified: true,
      supportsReasoning: true,
      supportsPromptCaching: true,
      supportsBatch: true,
      supportedExtensions: [],
      pricing: {
        inputPerMillionUsd: 2,
        cachedInputPerMillionUsd: 0.5,
        reasoningPerMillionUsd: 8,
        audioPerMillionUsd: 10,
        outputPerMillionUsd: 8,
      },
    },
  ]);
  const cutoverMs = performance.now() - cutoverStart;

  const runAfter = await platform.executionEngine.execute({
    manifest,
    callerPrincipal: principal,
    userPrompt: "Summarize service readiness status.",
  });

  const passed =
    swapRes.ok &&
    runBefore.status === "completed" &&
    runAfter.status === "completed" &&
    runBefore.output.includes("provider-alpha") &&
    runAfter.output.includes("provider-beta") &&
    cutoverMs < 300_000;

  return {
    gateName: "Provider swap portability",
    passed,
    targetMetric: "Zero agent code edits; capability-profile cutover <= 5 min; 100% pass",
    observedMetric: `cutover=${cutoverMs.toFixed(2)}ms, before=${runBefore.trajectory.modelFamily}, after=${runAfter.trajectory.modelFamily}`,
    durationMs: Number((performance.now() - startMs).toFixed(2)),
  };
}
