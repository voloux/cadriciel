import type {
  AgentSkillsManager,
  InternalRpcToolAdapter,
  McpGateway,
  SandboxManager,
  SharedWorkspaceDrive,
  ToolBroker,
} from "../../capabilities/index.js";
import type {
  ArtifactRegistry,
  PromotionController,
  SecretBroker,
} from "../../control-plane/index.js";
import type {
  A2aProtocolBus,
  AgentExecutionEngine,
  HitlApprovalManager,
  IdempotencyLedger,
  InMemoryCheckpointStore,
  TriggerScheduler,
} from "../../execution/index.js";
import type { AgUiStreamController } from "../../interaction/index.js";
import type { EnterpriseMemoryFabric } from "../../knowledge-memory/index.js";
import type {
  AsyncBatchInferenceQueue,
  MockModelProviderAdapter,
  NormalizedModelGateway,
} from "../../model-gateway/index.js";
import type {
  GovernedImprovementEngine,
  OtelGenAiTracer,
  SemanticDriftClassifier,
  TrajectoryEvaluator,
} from "../../observability-eval/index.js";
import type {
  C2paProvenanceService,
  ComplianceRegistry,
  ContentGuardrailPipeline,
  DeterministicPolicyEngine,
  GlobalKillSwitch,
  NhiIdentityService,
  WormAuditLedger,
} from "../../security-compliance/index.js";
import type { FinOpsLedger } from "../finops/fin_ops_ledger.js";
import type { HaReplicationCoordinator } from "../ha/ha_replication_coordinator.js";
import type { TrajectoryReplayDebugger } from "../replay/trajectory_replay_debugger.js";
import type { TenantIsolationManager } from "../tenancy/tenant_isolation_manager.js";

export interface LocalAgentPlatform {
  readonly artifactRegistry: ArtifactRegistry;
  readonly promotionController: PromotionController;
  readonly secretBroker: SecretBroker;
  readonly primaryProvider: MockModelProviderAdapter;
  readonly fallbackProvider: MockModelProviderAdapter;
  readonly modelGateway: NormalizedModelGateway;
  readonly batchQueue: AsyncBatchInferenceQueue;
  readonly agUi: AgUiStreamController;
  readonly memoryFabric: EnterpriseMemoryFabric;
  readonly internalRpcAdapter: InternalRpcToolAdapter;
  readonly mcpGateway: McpGateway;
  readonly toolBroker: ToolBroker;
  readonly skillsManager: AgentSkillsManager;
  readonly sandboxManager: SandboxManager;
  readonly sharedWorkspace: SharedWorkspaceDrive;
  readonly nhiService: NhiIdentityService;
  readonly guardrails: ContentGuardrailPipeline;
  readonly policyEngine: DeterministicPolicyEngine;
  readonly complianceRegistry: ComplianceRegistry;
  readonly c2paService: C2paProvenanceService;
  readonly auditLedger: WormAuditLedger;
  readonly killSwitch: GlobalKillSwitch;
  readonly tracer: OtelGenAiTracer;
  readonly driftClassifier: SemanticDriftClassifier;
  readonly evaluator: TrajectoryEvaluator;
  readonly improvementEngine: GovernedImprovementEngine;
  readonly checkpointStore: InMemoryCheckpointStore;
  readonly idempotencyLedger: IdempotencyLedger;
  readonly hitlManager: HitlApprovalManager;
  readonly triggerScheduler: TriggerScheduler;
  readonly a2aBus: A2aProtocolBus;
  readonly executionEngine: AgentExecutionEngine;
  readonly tenantIsolation: TenantIsolationManager;
  readonly finOpsLedger: FinOpsLedger;
  readonly haCoordinator: HaReplicationCoordinator;
  readonly replayDebugger: TrajectoryReplayDebugger;
}
