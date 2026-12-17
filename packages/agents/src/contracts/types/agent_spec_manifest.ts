import type { AgentArchetype } from "./agent_archetype.js";
import type { EuAiActRiskTier } from "./eu_ai_act_risk_tier.js";
import type { ReasoningEffort } from "./reasoning_effort.js";
import type { SideEffectClass } from "./side_effect_class.js";

export interface AgentSpecManifest {
  readonly apiVersion: "agentplatform.io/v1";
  readonly kind: "AgentSpec";
  readonly metadata: {
    readonly name: string;
    readonly version: string;
    readonly owner: string;
    readonly costCenter: string;
    readonly compliance: {
      readonly euAiActRiskTier: EuAiActRiskTier;
      readonly disclosureRequired: boolean;
      readonly c2paMarkingEnabled: boolean;
      readonly dataResidencyRegions: readonly string[];
      readonly zdrProvidersOnly: boolean;
    };
  };
  readonly spec: {
    readonly archetype: AgentArchetype;
    readonly triggers?: ReadonlyArray<{
      readonly type: "ag-ui-session" | "webhook" | "webrtc-voice" | "cron" | "queue" | "event-bus";
      readonly source?: string;
      readonly schedule?: string;
      readonly sipEnabled?: boolean;
    }>;
    readonly runtime: {
      readonly executionPath: "fast-path" | "durable";
      readonly maxSteps: number;
      readonly maxWallClockSeconds: number;
      readonly maxCostUsd: number;
      readonly loopDetection?: {
        readonly maxIdenticalToolCalls: number;
        readonly action: "escalate-human" | "terminate";
      };
    };
    readonly modelPolicy: {
      readonly capabilityProfile: string;
      readonly reasoning?: {
        readonly effort: ReasoningEffort;
        readonly maxThinkingTokens?: number;
        readonly returnThinkingSummary?: boolean;
      };
      readonly structuredOutputEnforced?: boolean;
      readonly promptCaching?: "disabled" | "preferred" | "required";
      readonly routingStrategy?: "latency-health-cost" | "lowest-cost" | "lowest-latency";
      readonly fallbackProfiles?: readonly string[];
      readonly embeddingProfile?: string;
      readonly rerankerProfile?: string;
    };
    readonly interaction?: {
      readonly streamProtocol: "ag-ui";
      readonly generativeUiSpecs?: ReadonlyArray<"a2ui" | "open-json-ui" | "mcp-apps">;
      readonly voice?: {
        readonly architecture: "cascaded" | "native-speech-to-speech";
        readonly transport: "webrtc-sfu";
        readonly sttProfile?: string;
        readonly ttsProfile?: string;
        readonly semanticTurnDetection?: boolean;
        readonly bargeInEnabled?: boolean;
      };
    };
    readonly instructions: {
      readonly systemPromptRef: string;
      readonly inlineSystemPrompt?: string;
    };
    readonly memory?: {
      readonly working?: {
        readonly compactionThresholdTokens: number;
        readonly preservePrefixCache: boolean;
        readonly externalizeToolOutputsAboveBytes: number;
      };
      readonly episodic?: {
        readonly enabled: boolean;
        readonly namespace: string;
        readonly retentionDays: number;
        readonly asyncConsolidation: boolean;
      };
      readonly semantic?: {
        readonly enabled: boolean;
        readonly scopes: readonly string[];
        readonly bitemporalHistory: boolean;
        readonly injectionScreening: "strict" | "standard";
      };
      readonly procedural?: { readonly readOnlyAtRuntime: boolean; readonly versionRef: string };
    };
    readonly rag?: {
      readonly collections: ReadonlyArray<{
        readonly id: string;
        readonly mode: "auto-inject" | "agentic-tool";
        readonly embeddingProfile: string;
        readonly retrieval: "hybrid-rrf" | "dense" | "bm25";
        readonly topK: number;
        readonly rerankTopN?: number;
        readonly enforceDocumentAcl: boolean;
        readonly requireCitations: boolean;
      }>;
    };
    readonly tools?: {
      readonly custom?: ReadonlyArray<{
        readonly ref: string;
        readonly sideEffectClass: SideEffectClass;
        readonly idempotencyRequired: boolean;
        readonly nonIdempotentWrite?: boolean;
        readonly authMode: "workload-identity" | "per-user-oauth" | "none";
        readonly timeoutSeconds: number;
      }>;
      readonly mcpServers?: ReadonlyArray<{
        readonly name: string;
        readonly transport: "streamable-http" | "stdio-sandbox";
        readonly specVersion: "2026-07-28";
        readonly authMode?: "workload-identity" | "per-user-oauth";
        readonly tasksExtensionEnabled?: boolean;
        readonly pinnedSchemaSha256: string;
        readonly allowedTools: readonly string[];
        readonly sideEffectOverrides: Readonly<Record<string, SideEffectClass>>;
      }>;
    };
    readonly skills?: {
      readonly standard: "agentskills-v1";
      readonly loadingPolicy: "progressive";
      readonly maxActiveSkillsPerRun: number;
      readonly evictOnSubtaskComplete: boolean;
      readonly registryRefs: readonly string[];
    };
    readonly orchestration?: {
      readonly delegationProtocol: "a2a-v1";
      readonly maxDelegationDepth: number;
      readonly handoffMode: "typed-envelope";
      readonly permissionAttenuation: "strict-subset";
      readonly allowedWorkers: ReadonlyArray<{
        readonly agentRef: string;
        readonly protocol: "internal-rpc" | "a2a-v1";
      }>;
    };
    readonly sandbox?: {
      readonly enabled: boolean;
      readonly computeIsolation:
        | "firecracker-microvm"
        | "gvisor-gpu"
        | "kata-gpu"
        | "shared-container";
      readonly browserComputerUse?: {
        readonly enabled: boolean;
        readonly cdpPortInternalOnly: boolean;
        readonly liveHumanTakeover: boolean;
        readonly recordSessionVideo: boolean;
      };
      readonly pauseOnIdleSeconds?: number;
      readonly networkEgress: {
        readonly defaultPolicy: "deny-all" | "allow-all";
        readonly allowedDomains: readonly string[];
        readonly inspectHttpProxy: boolean;
      };
    };
    readonly governance: {
      readonly nhiIdentity: string;
      readonly policyBundleRef: string;
      readonly humanApprovalRequiredFor: readonly string[];
      readonly piiRedactionMode: "strict" | "standard" | "off";
      readonly auditRetentionDays: number;
    };
    readonly observability?: {
      readonly otelGenAiEnabled: boolean;
      readonly captureRawPayloads: boolean;
      readonly inlineDriftClassifiers?: readonly string[];
    };
    readonly selfImprovement?: {
      readonly mode: "offline-gated" | "disabled";
      readonly feedbackSources: readonly string[];
      readonly mutableTargets: ReadonlyArray<
        "procedural-memory" | "skills" | "routing-weights" | "retrieval-tuning"
      >;
      readonly promotionGate: {
        readonly benchmarkSuite: string;
        readonly adversarialSuite: string;
        readonly minPassRateDelta: number;
        readonly maxSafetyRegression: number;
        readonly maxCostIncreasePercent: number;
        readonly canaryTrafficPercent: number;
        readonly requireHumanApproval: boolean;
      };
    };
  };
}
