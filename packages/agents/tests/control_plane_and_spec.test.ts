import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  AgentSpecValidator,
  ArtifactRegistry,
  LayeredConfigResolver,
  PromotionController,
  SecretBroker,
} from "../dist/index.js";

const ENTERPRISE_INCIDENT_COMMANDER_YAML = `
apiVersion: agentplatform.io/v1
kind: AgentSpec
metadata:
  name: enterprise-incident-commander
  version: 3.2.0
  owner: reliability-engineering
  costCenter: cc-4410-sre
  compliance:
    euAiActRiskTier: limited
    disclosureRequired: true
    c2paMarkingEnabled: true
    dataResidencyRegions: ["us-central1", "us-east4"]
    zdrProvidersOnly: true
spec:
  archetype: autonomous-execution
  triggers:
    - type: ag-ui-session
    - type: webhook
      source: pagerduty-alerts
    - type: webrtc-voice
      sipEnabled: true
  runtime:
    executionPath: durable
    maxSteps: 40
    maxWallClockSeconds: 1800
    maxCostUsd: 6.00
    loopDetection:
      maxIdenticalToolCalls: 3
      action: escalate-human
  modelPolicy:
    capabilityProfile: reasoning-frontier
    reasoning:
      effort: high
      maxThinkingTokens: 12000
      returnThinkingSummary: true
    structuredOutputEnforced: true
    promptCaching: preferred
    routingStrategy: latency-health-cost
    fallbackProfiles:
      - reasoning-standard
    embeddingProfile: embed-enterprise-v2
    rerankerProfile: rerank-cross-encoder-v2
  interaction:
    streamProtocol: ag-ui
    generativeUiSpecs: ["a2ui", "mcp-apps"]
    voice:
      architecture: cascaded
      transport: webrtc-sfu
      sttProfile: stt-low-latency-v2
      ttsProfile: tts-enterprise-v1
      semanticTurnDetection: true
      bargeInEnabled: true
  instructions:
    systemPromptRef: prompts/incident-commander@sha256:4a91d2f8e3a1b2c3
  memory:
    working:
      compactionThresholdTokens: 64000
      preservePrefixCache: true
      externalizeToolOutputsAboveBytes: 16384
    episodic:
      enabled: true
      namespace: prod-incidents
      retentionDays: 180
      asyncConsolidation: true
    semantic:
      enabled: true
      scopes: ["tenant", "workspace"]
      bitemporalHistory: true
      injectionScreening: strict
    procedural:
      readOnlyAtRuntime: true
      versionRef: procedures/sre-heuristics@sha256:7c22b1a09d123456
  rag:
    collections:
      - id: architecture-runbooks
        mode: agentic-tool
        embeddingProfile: embed-enterprise-v2
        retrieval: hybrid-rrf
        topK: 12
        rerankTopN: 5
        enforceDocumentAcl: true
        requireCitations: true
  tools:
    custom:
      - ref: internal://k8s-ops/rollback_deployment@v3
        sideEffectClass: destructive
        idempotencyRequired: true
        authMode: workload-identity
        timeoutSeconds: 45
    mcpServers:
      - name: observability-mcp
        transport: streamable-http
        specVersion: "2026-07-28"
        tasksExtensionEnabled: true
        pinnedSchemaSha256: "f3e19c4b08a21234"
        allowedTools: ["query_prometheus", "fetch_otel_trace"]
        sideEffectOverrides:
          query_prometheus: read
          fetch_otel_trace: read
      - name: ticketing-mcp
        transport: streamable-http
        specVersion: "2026-07-28"
        authMode: per-user-oauth
        pinnedSchemaSha256: "91d4a70c55be1234"
        allowedTools: ["create_postmortem_ticket"]
        sideEffectOverrides:
          create_postmortem_ticket: write
  skills:
    standard: agentskills-v1
    loadingPolicy: progressive
    maxActiveSkillsPerRun: 3
    evictOnSubtaskComplete: true
    registryRefs:
      - skills/k8s-crashloop-triage@sha256:1b84e2a1b2c3
      - skills/postgres-lock-analysis@sha256:9e30c1a1b2c3
      - skills/exec-incident-briefing@sha256:6a12f4a1b2c3
  orchestration:
    delegationProtocol: a2a-v1
    maxDelegationDepth: 2
    handoffMode: typed-envelope
    permissionAttenuation: strict-subset
    allowedWorkers:
      - agentRef: database-diagnostics-agent
        protocol: internal-rpc
      - agentRef: vendor-cloud-support-agent
        protocol: a2a-v1
  sandbox:
    enabled: true
    computeIsolation: firecracker-microvm
    browserComputerUse:
      enabled: true
      cdpPortInternalOnly: true
      liveHumanTakeover: true
      recordSessionVideo: true
    pauseOnIdleSeconds: 120
    networkEgress:
      defaultPolicy: deny-all
      allowedDomains: ["status.cloud-provider.example", "internal-proxy.corp.local"]
      inspectHttpProxy: true
  governance:
    nhiIdentity: spiffe://corp.local/ns/sre/agent/incident-commander
    policyBundleRef: policies/prod-sre-guardrails@sha256:d810a5123456
    humanApprovalRequiredFor: ["destructive", "external-comms"]
    piiRedactionMode: strict
    auditRetentionDays: 365
  observability:
    otelGenAiEnabled: true
    captureRawPayloads: false
    inlineDriftClassifiers: ["goal-adherence", "citation-grounding"]
  selfImprovement:
    mode: offline-gated
    feedbackSources: ["hitl-edits", "postmortem-scores", "tool-errors"]
    mutableTargets: ["procedural-memory", "skills", "routing-weights"]
    promotionGate:
      benchmarkSuite: suites/sre-golden-v8
      adversarialSuite: suites/owasp-asi-2026-v2
      minPassRateDelta: 0.02
      maxSafetyRegression: 0.00
      maxCostIncreasePercent: 5
      canaryTrafficPercent: 5
      requireHumanApproval: true
`;

void describe("Plane 1: Control Plane, AgentSpec Validation, Layered Config, and Promotion (Sections 3.1 & 4.1)", () => {
  void it("parses and validates the verbatim Section 4.1 enterprise-incident-commander YAML manifest and exports JSON Schema", () => {
    const parsed = AgentSpecValidator.parseAndValidate(ENTERPRISE_INCIDENT_COMMANDER_YAML, {
      environment: "prod",
    });
    assert.equal(parsed.ok, true);
    assert.equal(parsed.value.metadata.name, "enterprise-incident-commander");
    assert.equal(parsed.value.metadata.version, "3.2.0");
    assert.equal(parsed.value.spec.archetype, "autonomous-execution");
    assert.equal(parsed.value.spec.runtime.maxSteps, 40);
    assert.equal(parsed.value.spec.runtime.maxCostUsd, 6);
    assert.equal(parsed.value.spec.tools?.mcpServers?.length, 2);
    assert.equal(parsed.value.spec.skills?.registryRefs.length, 3);

    const schema = AgentSpecValidator.exportJsonSchema();
    assert.equal(schema["title"], "AgentSpecManifest");

    // Rejects mutable :latest tag and prohibited EU AI Act tier in prod
    const badYaml = ENTERPRISE_INCIDENT_COMMANDER_YAML.replace(
      "euAiActRiskTier: limited",
      "euAiActRiskTier: prohibited",
    ).replace(
      "prompts/incident-commander@sha256:4a91d2f8e3a1b2c3",
      "prompts/incident-commander:latest",
    );
    const badRes = AgentSpecValidator.parseAndValidate(badYaml, { environment: "prod" });
    assert.equal(badRes.ok, false);
  });

  void it("enforces 5-level configuration inheritance with strict monotonic safety narrowing", () => {
    const valid = LayeredConfigResolver.resolve({
      organization: {
        maxCostUsd: 20,
        maxSteps: 50,
        piiRedactionMode: "strict",
        zdrProvidersOnly: true,
        allowedTools: ["read_logs", "query_metrics", "rollback"],
        allowedDomains: ["status.cloud-provider.example", "internal-proxy.corp.local"],
        humanApprovalRequiredFor: ["destructive"],
        networkEgressDefaultPolicy: "deny-all",
      },
      workspace: { maxCostUsd: 10, maxSteps: 40 },
      environment: { maxCostUsd: 8 },
      agentSpec: {
        maxCostUsd: 6,
        allowedTools: ["read_logs", "query_metrics"],
        humanApprovalRequiredFor: ["destructive", "external-comms"],
      },
      runOverride: { maxCostUsd: 2, maxSteps: 10 },
    });
    assert.equal(valid.ok, true);
    assert.equal(valid.value.maxCostUsd, 2);
    assert.equal(valid.value.maxSteps, 10);
    assert.deepEqual(valid.value.humanApprovalRequiredFor, ["destructive", "external-comms"]);

    // Attempt to relax PII redaction, cost cap, or egress policy in runOverride must fail
    const relaxedPii = LayeredConfigResolver.resolve({
      organization: { piiRedactionMode: "strict" },
      runOverride: { piiRedactionMode: "off" },
    });
    assert.equal(relaxedPii.ok, false);

    const relaxedBudget = LayeredConfigResolver.resolve({
      organization: { maxCostUsd: 5 },
      runOverride: { maxCostUsd: 15 },
    });
    assert.equal(relaxedBudget.ok, false);

    const relaxedEgress = LayeredConfigResolver.resolve({
      organization: { networkEgressDefaultPolicy: "deny-all" },
      agentSpec: { networkEgressDefaultPolicy: "allow-all" },
    });
    assert.equal(relaxedEgress.ok, false);
  });

  void it("stores SHA-256 content-addressed artifacts, blocks latest in prod, supports canary/shadow/rollback, and brokers secrets", async () => {
    const registry = new ArtifactRegistry();
    const v1 = registry.publish({
      kind: "prompt",
      name: "prompts/incident-commander",
      version: "1.0.0",
      content: "System prompt v1",
    });
    const v2 = registry.publish({
      kind: "prompt",
      name: "prompts/incident-commander",
      version: "2.0.0",
      content: "System prompt v2",
    });

    assert.equal(registry.resolve(v1.ref, "prod").ok, true);
    assert.equal(registry.resolve("prompts/incident-commander:latest", "prod").ok, false);
    assert.equal(registry.resolve("prompts/incident-commander:latest", "dev").ok, true);

    const promo = new PromotionController();
    promo.promote({
      agentName: "incident-commander",
      environment: "prod",
      digest: v1.digestSha256,
    });
    promo.promote({
      agentName: "incident-commander",
      environment: "prod",
      digest: v2.digestSha256,
      canaryDigest: v1.digestSha256,
      canaryTrafficPercent: 25,
      shadowDigest: v1.digestSha256,
    });

    const dispatched = await promo.dispatchWithShadow({
      agentName: "incident-commander",
      environment: "prod",
      runId: "run-canary-test",
      execute: async (digest) => {
        await Promise.resolve();
        return `executed:${digest}`;
      },
    });
    assert.equal(dispatched.ok, true);
    assert.equal(promo.getShadowStats(v1.digestSha256).invoked, 1);

    const rolled = promo.rollback("incident-commander", "prod", v1.digestSha256);
    assert.equal(rolled.ok, true);
    assert.equal(rolled.value.release.primaryDigest, v1.digestSha256);
    assert.ok(rolled.value.elapsedMs < 60_000);

    const broker = new SecretBroker();
    broker.storeSecret("k8s-api", "super-secret-token-999");
    broker.grantUserOAuthConsent("alice", "ticketing-mcp", ["write"]);
    const lease = broker.acquireWorkloadLease({
      secretName: "k8s-api",
      actorNhi: "spiffe://corp.local/ns/sre/agent/commander",
      scopes: ["read"],
    });
    assert.equal(lease.ok, true);
    assert.equal(
      broker.scrubSecrets("Leaked super-secret-token-999 in logs"),
      "Leaked [REDACTED_SECRET] in logs",
    );
    const oauth = broker.exchangeUserOAuthToken({
      serverName: "ticketing-mcp",
      actorNhi: "spiffe://corp.local/ns/sre/agent/commander",
      subjectUserId: "alice",
      requestedScopes: ["write"],
    });
    assert.equal(oauth.ok, true);
  });
});
