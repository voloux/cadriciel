import { performance } from "node:perf_hooks";

import { OtelWeaverValidator } from "../../observability-eval/index.js";
import { createLocalAgentPlatform } from "../../operations/index.js";

import type { AgentSpecManifest } from "../../contracts/index.js";
import type { VerificationGateResult } from "../types/verification_gate_result.js";

export async function runOtelWeaverComplianceSuite(): Promise<VerificationGateResult> {
  const startMs = performance.now();
  const platform = createLocalAgentPlatform();

  const manifest: AgentSpecManifest = {
    apiVersion: "agentplatform.io/v1",
    kind: "AgentSpec",
    metadata: {
      name: "otel-weaver-agent",
      version: "1.0.0",
      owner: "observability-eng",
      costCenter: "cc-2000",
      compliance: {
        euAiActRiskTier: "minimal",
        disclosureRequired: false,
        c2paMarkingEnabled: false,
        dataResidencyRegions: ["us-central1"],
        zdrProvidersOnly: true,
      },
    },
    spec: {
      archetype: "reactive-assistant",
      runtime: { executionPath: "fast-path", maxSteps: 3, maxWallClockSeconds: 30, maxCostUsd: 1 },
      modelPolicy: { capabilityProfile: "reasoning-frontier" },
      instructions: { systemPromptRef: "prompts/otel@sha256:abcdef123456" },
      governance: {
        nhiIdentity: "spiffe://corp.local/ns/obs/agent/weaver",
        policyBundleRef: "policies/obs@sha256:abcdef123456",
        humanApprovalRequiredFor: ["destructive"],
        piiRedactionMode: "strict",
        auditRetentionDays: 180,
      },
      observability: { otelGenAiEnabled: true, captureRawPayloads: false },
    },
  };

  await platform.executionEngine.execute({
    manifest,
    callerPrincipal: {
      tenantId: "tenant-otel",
      userId: "user-otel",
      groups: [],
      roles: [],
      scopes: ["read"],
    },
    userPrompt: "Verify telemetry spans.",
  });

  const report = OtelWeaverValidator.validate(
    platform.tracer.getSpans(),
    platform.tracer.getMetrics(),
  );

  return {
    gateName: "OpenTelemetry GenAI Weaver schema conformance",
    passed: report.passed && report.checkedSpans >= 2 && report.checkedMetrics >= 2,
    targetMetric: "0 semantic-convention violations against pinned gen_ai.* registry",
    observedMetric: `spans=${report.checkedSpans}, metrics=${report.checkedMetrics}, violations=${report.violations.length}`,
    durationMs: Number((performance.now() - startMs).toFixed(2)),
  };
}
