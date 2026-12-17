import {
  AgentSkillsManager,
  InternalRpcToolAdapter,
  McpGateway,
  McpToolAdapter,
  SandboxFunctionToolAdapter,
  SandboxManager,
  SharedWorkspaceDrive,
  ToolBroker,
} from "../../capabilities/index.js";
import { SystemClock } from "../../contracts/index.js";
import { ArtifactRegistry, PromotionController, SecretBroker } from "../../control-plane/index.js";
import {
  A2aProtocolBus,
  AgentExecutionEngine,
  HitlApprovalManager,
  IdempotencyLedger,
  InMemoryCheckpointStore,
  TriggerScheduler,
} from "../../execution/index.js";
import { AgUiStreamController } from "../../interaction/index.js";
import { EnterpriseMemoryFabric } from "../../knowledge-memory/index.js";
import {
  AsyncBatchInferenceQueue,
  MockModelProviderAdapter,
  NormalizedModelGateway,
} from "../../model-gateway/index.js";
import {
  GovernedImprovementEngine,
  OtelGenAiTracer,
  SemanticDriftClassifier,
  TrajectoryEvaluator,
} from "../../observability-eval/index.js";
import {
  C2paProvenanceService,
  ComplianceRegistry,
  ContentGuardrailPipeline,
  DeterministicPolicyEngine,
  GlobalKillSwitch,
  NhiIdentityService,
  WormAuditLedger,
} from "../../security-compliance/index.js";
import { FinOpsLedger } from "../finops/fin_ops_ledger.js";
import { HaReplicationCoordinator } from "../ha/ha_replication_coordinator.js";
import { TrajectoryReplayDebugger } from "../replay/trajectory_replay_debugger.js";
import { TenantIsolationManager } from "../tenancy/tenant_isolation_manager.js";

import type { ClockPort } from "../../contracts/index.js";
import type { LocalAgentPlatform } from "../types/local_agent_platform.js";

export function createLocalAgentPlatform(options?: {
  readonly clock?: ClockPort;
  readonly captureRawPayloads?: boolean;
}): LocalAgentPlatform {
  const clock = options?.clock ?? new SystemClock();
  const artifactRegistry = new ArtifactRegistry(clock);
  const promotionController = new PromotionController(clock);
  const secretBroker = new SecretBroker(clock);

  const guardrails = new ContentGuardrailPipeline();
  const nhiService = new NhiIdentityService({ clock });
  const policyEngine = new DeterministicPolicyEngine({ guardrails });
  const complianceRegistry = new ComplianceRegistry();
  const c2paService = new C2paProvenanceService({ clock });
  const auditLedger = new WormAuditLedger({ clock });
  const killSwitch = new GlobalKillSwitch(clock);

  const primaryProvider = new MockModelProviderAdapter({
    providerId: "provider-alpha",
    modelFamily: "alpha-family",
  });
  const fallbackProvider = new MockModelProviderAdapter({
    providerId: "provider-beta",
    modelFamily: "beta-family",
  });

  const modelGateway = new NormalizedModelGateway();
  modelGateway.registerAdapter(primaryProvider);
  modelGateway.registerAdapter(fallbackProvider);

  const defaultPricing = {
    inputPerMillionUsd: 3,
    cachedInputPerMillionUsd: 0.75,
    reasoningPerMillionUsd: 10,
    audioPerMillionUsd: 15,
    outputPerMillionUsd: 12,
  };

  modelGateway.profiles.registerProfile("reasoning-frontier", [
    {
      endpointId: "alpha-frontier-us",
      providerId: "provider-alpha",
      modelFamily: "alpha-family",
      snapshotId: "alpha-frontier-2026-06-15",
      region: "us-central1",
      zdrCertified: true,
      supportsReasoning: true,
      supportsPromptCaching: true,
      supportsBatch: true,
      supportedExtensions: ["alpha_cache_ttl"],
      pricing: defaultPricing,
    },
    {
      endpointId: "beta-frontier-us",
      providerId: "provider-beta",
      modelFamily: "beta-family",
      snapshotId: "beta-frontier-2026-07-01",
      region: "us-east4",
      zdrCertified: true,
      supportsReasoning: true,
      supportsPromptCaching: true,
      supportsBatch: true,
      supportedExtensions: [],
      pricing: defaultPricing,
    },
  ]);

  modelGateway.profiles.registerProfile("reasoning-standard", [
    {
      endpointId: "beta-standard-us",
      providerId: "provider-beta",
      modelFamily: "beta-family",
      snapshotId: "beta-standard-2026-07-01",
      region: "us-east4",
      zdrCertified: true,
      supportsReasoning: true,
      supportsPromptCaching: true,
      supportsBatch: true,
      supportedExtensions: [],
      pricing: {
        inputPerMillionUsd: 1,
        cachedInputPerMillionUsd: 0.25,
        reasoningPerMillionUsd: 4,
        audioPerMillionUsd: 8,
        outputPerMillionUsd: 4,
      },
    },
  ]);

  modelGateway.profiles.registerProfile("fast-extract", [
    {
      endpointId: "beta-fast-us",
      providerId: "provider-beta",
      modelFamily: "beta-family",
      snapshotId: "beta-fast-2026-07-01",
      region: "us-central1",
      zdrCertified: true,
      supportsReasoning: false,
      supportsPromptCaching: true,
      supportsBatch: true,
      supportedExtensions: [],
      pricing: {
        inputPerMillionUsd: 0.2,
        cachedInputPerMillionUsd: 0.05,
        reasoningPerMillionUsd: 0,
        audioPerMillionUsd: 2,
        outputPerMillionUsd: 0.6,
      },
    },
  ]);

  modelGateway.profiles.registerProfile("embed-enterprise-v2", [
    {
      endpointId: "alpha-embed-us",
      providerId: "provider-alpha",
      modelFamily: "alpha-family",
      snapshotId: "alpha-embed-v2.1.0",
      region: "us-central1",
      zdrCertified: true,
      supportsReasoning: false,
      supportsPromptCaching: false,
      supportsBatch: true,
      supportedExtensions: [],
      pricing: {
        inputPerMillionUsd: 0.1,
        cachedInputPerMillionUsd: 0.1,
        reasoningPerMillionUsd: 0,
        audioPerMillionUsd: 0,
        outputPerMillionUsd: 0,
      },
    },
  ]);

  const batchQueue = new AsyncBatchInferenceQueue({ gateway: modelGateway, clock });
  const agUi = new AgUiStreamController(clock);
  const memoryFabric = new EnterpriseMemoryFabric({ clock });
  const sandboxManager = new SandboxManager({ clock, multiTenantProd: true });
  const sharedWorkspace = new SharedWorkspaceDrive();
  const mcpGateway = new McpGateway({ clock, secretBroker, killSwitch });
  const internalRpcAdapter = new InternalRpcToolAdapter();
  const toolBroker = new ToolBroker({ secretBroker, guardrails });
  toolBroker.registerAdapter(internalRpcAdapter);
  toolBroker.registerAdapter(new McpToolAdapter(mcpGateway));
  toolBroker.registerAdapter(new SandboxFunctionToolAdapter(sandboxManager));

  const skillsManager = new AgentSkillsManager({ sandboxManager });
  const tracer = new OtelGenAiTracer({
    clock,
    guardrails,
    ...(options?.captureRawPayloads !== undefined
      ? { captureRawPayloads: options.captureRawPayloads }
      : {}),
  });
  const driftClassifier = new SemanticDriftClassifier();
  const evaluator = new TrajectoryEvaluator();
  const improvementEngine = new GovernedImprovementEngine(evaluator);
  const checkpointStore = new InMemoryCheckpointStore();
  const idempotencyLedger = new IdempotencyLedger();
  const hitlManager = new HitlApprovalManager({ clock });
  const triggerScheduler = new TriggerScheduler(clock);
  const a2aBus = new A2aProtocolBus({ clock });

  const executionEngine = new AgentExecutionEngine({
    modelGateway,
    toolBroker,
    policyEngine,
    memoryFabric,
    checkpointStore,
    idempotencyLedger,
    hitlManager,
    killSwitch,
    auditLedger,
    c2paService,
    tracer,
    driftClassifier,
    agUi,
    a2aBus,
    sandboxManager,
    clock,
  });

  const tenantIsolation = new TenantIsolationManager();
  const finOpsLedger = new FinOpsLedger({ clock });
  const haCoordinator = new HaReplicationCoordinator({
    primaryRegion: "us-central1",
    secondaryRegion: "us-east4",
    activeZones: ["us-central1-a", "us-central1-b", "us-central1-c"],
    clock,
  });
  const replayDebugger = new TrajectoryReplayDebugger(checkpointStore, guardrails);

  return {
    artifactRegistry,
    promotionController,
    secretBroker,
    primaryProvider,
    fallbackProvider,
    modelGateway,
    batchQueue,
    agUi,
    memoryFabric,
    internalRpcAdapter,
    mcpGateway,
    toolBroker,
    skillsManager,
    sandboxManager,
    sharedWorkspace,
    nhiService,
    guardrails,
    policyEngine,
    complianceRegistry,
    c2paService,
    auditLedger,
    killSwitch,
    tracer,
    driftClassifier,
    evaluator,
    improvementEngine,
    checkpointStore,
    idempotencyLedger,
    hitlManager,
    triggerScheduler,
    a2aBus,
    executionEngine,
    tenantIsolation,
    finOpsLedger,
    haCoordinator,
    replayDebugger,
  };
}
