import { performance } from "node:perf_hooks";

import { DeterministicIdGenerator, SystemClock } from "../../contracts/index.js";
import { AgUiStreamController } from "../../interaction/index.js";
import { EnterpriseMemoryFabric } from "../../knowledge-memory/index.js";
import { OtelGenAiTracer, SemanticDriftClassifier } from "../../observability-eval/index.js";
import {
  C2paProvenanceService,
  ContentGuardrailPipeline,
  DeterministicPolicyEngine,
  GlobalKillSwitch,
  WormAuditLedger,
} from "../../security-compliance/index.js";
import { A2aProtocolBus } from "../a2a/a2a_protocol_bus.js";
import { IdempotencyLedger } from "../durability/idempotency_ledger.js";
import { InMemoryCheckpointStore } from "../durability/in_memory_checkpoint_store.js";
import { HitlApprovalManager } from "../orchestration/hitl_approval_manager.js";

import type { SandboxManager, ToolBroker } from "../../capabilities/index.js";
import type {
  AgentSpecManifest,
  CanonicalMessage,
  CitedChunk,
  ClockPort,
  IdGeneratorPort,
  ModelGateway,
  PolicyDecision,
  PolicyEngine,
  ToolDescriptor,
  ToolExecutionResult,
} from "../../contracts/index.js";
import type { TrajectoryRecord } from "../../observability-eval/index.js";
import type { C2paCredential } from "../../security-compliance/index.js";
import type { AgentRunInput } from "../types/agent_run_input.js";
import type { AgentRunResult } from "../types/agent_run_result.js";
import type { CheckpointStore } from "../types/checkpoint_store.js";
import type { HitlApprovalTicket } from "../types/hitl_approval_ticket.js";
import type { WorkflowDagNode } from "../types/workflow_dag_node.js";

export class AgentExecutionEngine {
  readonly #modelGateway: ModelGateway;
  readonly #toolBroker: ToolBroker;
  readonly #policyEngine: PolicyEngine;
  readonly #memoryFabric: EnterpriseMemoryFabric;
  readonly #checkpointStore: CheckpointStore;
  readonly #idempotencyLedger: IdempotencyLedger;
  readonly #hitlManager: HitlApprovalManager;
  readonly #killSwitch: GlobalKillSwitch;
  readonly #auditLedger: WormAuditLedger;
  readonly #c2paService: C2paProvenanceService;
  readonly #tracer: OtelGenAiTracer;
  readonly #driftClassifier: SemanticDriftClassifier;
  readonly #agUi: AgUiStreamController;
  readonly #a2aBus: A2aProtocolBus;
  readonly #sandboxManager?: SandboxManager;
  readonly #clock: ClockPort;
  readonly #ids: IdGeneratorPort;
  readonly #activeRuns = new Map<string, AbortController>();
  readonly #guardrails = new ContentGuardrailPipeline();

  constructor(options: {
    readonly modelGateway: ModelGateway;
    readonly toolBroker: ToolBroker;
    readonly policyEngine?: PolicyEngine;
    readonly memoryFabric?: EnterpriseMemoryFabric;
    readonly checkpointStore?: CheckpointStore;
    readonly idempotencyLedger?: IdempotencyLedger;
    readonly hitlManager?: HitlApprovalManager;
    readonly killSwitch?: GlobalKillSwitch;
    readonly auditLedger?: WormAuditLedger;
    readonly c2paService?: C2paProvenanceService;
    readonly tracer?: OtelGenAiTracer;
    readonly driftClassifier?: SemanticDriftClassifier;
    readonly agUi?: AgUiStreamController;
    readonly a2aBus?: A2aProtocolBus;
    readonly sandboxManager?: SandboxManager;
    readonly clock?: ClockPort;
    readonly ids?: IdGeneratorPort;
  }) {
    this.#modelGateway = options.modelGateway;
    this.#toolBroker = options.toolBroker;
    this.#policyEngine = options.policyEngine ?? new DeterministicPolicyEngine();
    this.#memoryFabric = options.memoryFabric ?? new EnterpriseMemoryFabric();
    this.#checkpointStore = options.checkpointStore ?? new InMemoryCheckpointStore();
    this.#idempotencyLedger = options.idempotencyLedger ?? new IdempotencyLedger();
    this.#hitlManager = options.hitlManager ?? new HitlApprovalManager();
    this.#killSwitch = options.killSwitch ?? new GlobalKillSwitch();
    this.#auditLedger = options.auditLedger ?? new WormAuditLedger();
    this.#c2paService = options.c2paService ?? new C2paProvenanceService();
    this.#tracer = options.tracer ?? new OtelGenAiTracer();
    this.#driftClassifier = options.driftClassifier ?? new SemanticDriftClassifier();
    this.#agUi = options.agUi ?? new AgUiStreamController();
    this.#a2aBus = options.a2aBus ?? new A2aProtocolBus();
    if (options.sandboxManager !== undefined) {
      this.#sandboxManager = options.sandboxManager;
    }
    this.#clock = options.clock ?? new SystemClock();
    this.#ids = options.ids ?? new DeterministicIdGenerator();

    this.#killSwitch.subscribe((event) => {
      if (!event.active) {
        return;
      }
      if (event.scope === "run") {
        this.cancelRun(event.targetId);
      } else {
        for (const runId of this.#activeRuns.keys()) {
          this.cancelRun(runId);
        }
      }
    });
  }

  get checkpointStore(): CheckpointStore {
    return this.#checkpointStore;
  }

  get hitlManager(): HitlApprovalManager {
    return this.#hitlManager;
  }

  get a2aBus(): A2aProtocolBus {
    return this.#a2aBus;
  }

  get agUi(): AgUiStreamController {
    return this.#agUi;
  }

  cancelRun(runId: string): void {
    const controller = this.#activeRuns.get(runId);
    if (controller !== undefined) {
      controller.abort();
    }
    this.#a2aBus.cascadeCancelParentRun(runId);
    this.#sandboxManager?.terminateByRun(runId);
  }

  async execute(input: AgentRunInput): Promise<AgentRunResult> {
    const startPerfMs = performance.now();
    const { manifest, callerPrincipal } = input;
    const runId = input.resumeFromRunId ?? input.runId ?? this.#ids.nextId("run");
    const existingCheckpoint =
      input.resumeFromRunId !== undefined
        ? await this.#checkpointStore.loadLatest(input.resumeFromRunId)
        : null;
    const traceId = existingCheckpoint?.traceId ?? this.#tracer.newTraceId();
    const rootSpanId = this.#tracer.newSpanId();
    const rootStartMs = this.#clock.nowMs();

    const executionPathUsed = this.#selectExecutionPath(manifest);
    const controller = new AbortController();
    this.#activeRuns.set(runId, controller);

    const policyDecisions: PolicyDecision[] = [...(existingCheckpoint?.policyDecisions ?? [])];
    const toolResults: ToolExecutionResult[] = [...(existingCheckpoint?.toolResults ?? [])];
    const retrievedChunks: CitedChunk[] = [...(existingCheckpoint?.retrievedChunks ?? [])];
    let costAccumulatedUsd = existingCheckpoint?.costAccumulatedUsd ?? 0;
    let stepIndex = existingCheckpoint?.stepIndex ?? 0;
    let modelFamily = "provider-agnostic";
    let lastSnapshotId = manifest.spec.modelPolicy.capabilityProfile;

    const aiDisclosure = manifest.metadata.compliance.disclosureRequired
      ? this.#c2paService.createDisclosureNotice(manifest.metadata.name)
      : undefined;

    this.#agUi.emit({
      type: "RUN_STARTED",
      runId,
      agentName: manifest.metadata.name,
      timestampMs: this.#clock.nowMs(),
    });
    if (aiDisclosure !== undefined) {
      this.#agUi.emit({
        type: "AI_DISCLOSURE",
        runId,
        notice: aiDisclosure,
        timestampMs: this.#clock.nowMs(),
      });
    }

    try {
      const ksHit = this.#killSwitch.checkBlocked({
        runId,
        agentSpecRef: `${manifest.metadata.name}@${manifest.metadata.version}`,
        tenantId: callerPrincipal.tenantId,
      });
      if (ksHit !== null) {
        return this.#finalizeRun({
          runId,
          traceId,
          rootSpanId,
          rootStartMs,
          startPerfMs,
          manifest,
          tenantId: callerPrincipal.tenantId,
          executionPathUsed,
          status: "canceled",
          output: "",
          modelFamily,
          stepsExecuted: stepIndex,
          costAccumulatedUsd,
          toolResults,
          policyDecisions,
          retrievedChunks,
          objective: input.userPrompt,
          errorCode: "KILL_SWITCH_ACTIVE",
          errorMessage: `Run blocked by kill-switch (${ksHit.scope}:${ksHit.targetId}): ${ksHit.reason}`,
          ...(aiDisclosure !== undefined ? { aiDisclosure } : {}),
        });
      }

      this.#auditLedger.record({
        tenantId: callerPrincipal.tenantId,
        runId,
        actorNhi: manifest.spec.governance.nhiIdentity,
        subjectUserId: callerPrincipal.userId,
        eventType: "ingress",
        payload: { promptLength: input.userPrompt.length, archetype: manifest.spec.archetype },
        summary: `Ingress accepted for ${manifest.metadata.name}`,
        retentionDays: manifest.spec.governance.auditRetentionDays,
      });

      const ingressDecision = await this.#policyEngine.evaluateCheckpoint({
        checkpoint: "ingress",
        actorNhi: manifest.spec.governance.nhiIdentity,
        subjectUserId: callerPrincipal.userId,
        tenantId: callerPrincipal.tenantId,
        payload: input.userPrompt,
      });
      policyDecisions.push(ingressDecision);
      this.#auditLedger.record({
        tenantId: callerPrincipal.tenantId,
        runId,
        actorNhi: manifest.spec.governance.nhiIdentity,
        subjectUserId: callerPrincipal.userId,
        eventType: "policy_decision",
        payload: ingressDecision,
        summary: `Ingress policy: ${ingressDecision.effect}`,
        retentionDays: manifest.spec.governance.auditRetentionDays,
      });
      if (ingressDecision.effect === "deny") {
        return this.#finalizeRun({
          runId,
          traceId,
          rootSpanId,
          rootStartMs,
          startPerfMs,
          manifest,
          tenantId: callerPrincipal.tenantId,
          executionPathUsed,
          status: "failed",
          output: "",
          modelFamily,
          stepsExecuted: stepIndex,
          costAccumulatedUsd,
          toolResults,
          policyDecisions,
          retrievedChunks,
          objective: input.userPrompt,
          errorCode: "POLICY_DENIED",
          errorMessage: ingressDecision.reason,
          ...(aiDisclosure !== undefined ? { aiDisclosure } : {}),
        });
      }

      const effectivePrompt =
        ingressDecision.effect === "redact" && typeof ingressDecision.redactedPayload === "string"
          ? ingressDecision.redactedPayload
          : input.userPrompt;

      // Archetype 2: Deterministic Workflow DAG
      if (
        manifest.spec.archetype === "deterministic-workflow" &&
        input.workflowNodes !== undefined &&
        input.workflowNodes.length > 0
      ) {
        const dagOut = await this.#executeWorkflowDag(
          runId,
          traceId,
          rootSpanId,
          manifest,
          callerPrincipal.tenantId,
          input.workflowNodes,
          controller.signal,
        );
        stepIndex += input.workflowNodes.length;
        const outputStr = JSON.stringify(dagOut);
        return this.#finalizeRun({
          runId,
          traceId,
          rootSpanId,
          rootStartMs,
          startPerfMs,
          manifest,
          tenantId: callerPrincipal.tenantId,
          executionPathUsed: "durable",
          status: "completed",
          output: outputStr,
          modelFamily,
          stepsExecuted: stepIndex,
          costAccumulatedUsd,
          toolResults,
          policyDecisions,
          retrievedChunks,
          objective: effectivePrompt,
          ...(aiDisclosure !== undefined ? { aiDisclosure } : {}),
        });
      }

      // Archetype 3: Plan-and-Execute Scatter-Gather
      if (
        manifest.spec.archetype === "plan-and-execute" &&
        input.planSubtasks !== undefined &&
        input.planSubtasks.length > 0
      ) {
        const workerOutputs = await Promise.all(
          input.planSubtasks.map(async (subtask) => {
            const subStart = this.#clock.nowMs();
            let subText = "";
            let subCost = 0;
            for await (const chunk of this.#modelGateway.invoke(
              {
                runId: `${runId}:${subtask.id}`,
                tenantId: callerPrincipal.tenantId,
                capabilityProfile: manifest.spec.modelPolicy.capabilityProfile,
                ...(manifest.spec.modelPolicy.fallbackProfiles !== undefined
                  ? { fallbackProfiles: manifest.spec.modelPolicy.fallbackProfiles }
                  : {}),
                messages: [{ role: "user", content: [{ type: "text", text: subtask.objective }] }],
                maxCostRemainingUsd: Math.min(subtask.maxCostUsd, manifest.spec.runtime.maxCostUsd),
              },
              controller.signal,
            )) {
              if (chunk.type === "text_delta" && chunk.textDelta !== undefined) {
                subText += chunk.textDelta;
              }
              if (chunk.type === "usage" && chunk.usage !== undefined) {
                subCost += chunk.usage.costUsd;
              }
              if (chunk.providerFamily !== undefined) {
                modelFamily = chunk.providerFamily;
              }
              if (chunk.snapshotId !== undefined) {
                lastSnapshotId = chunk.snapshotId;
              }
            }
            this.#tracer.recordSpan({
              traceId,
              parentSpanId: rootSpanId,
              name: "chat",
              startTimeMs: subStart,
              attributes: {
                "gen_ai.system": modelFamily,
                "gen_ai.request.model": lastSnapshotId,
                "gen_ai.usage.input_tokens": 25,
                "gen_ai.usage.output_tokens": 25,
              },
            });
            return { id: subtask.id, output: subText, costUsd: subCost };
          }),
        );
        for (const wo of workerOutputs) {
          costAccumulatedUsd += wo.costUsd;
        }
        stepIndex += workerOutputs.length + 1;
        const synthesized = workerOutputs.map((wo) => `[${wo.id}] ${wo.output}`).join("\n");
        return this.#finalizeRun({
          runId,
          traceId,
          rootSpanId,
          rootStartMs,
          startPerfMs,
          manifest,
          tenantId: callerPrincipal.tenantId,
          executionPathUsed: "durable",
          status: "completed",
          output: synthesized,
          modelFamily,
          stepsExecuted: stepIndex,
          costAccumulatedUsd,
          toolResults,
          policyDecisions,
          retrievedChunks,
          objective: effectivePrompt,
          ...(aiDisclosure !== undefined ? { aiDisclosure } : {}),
        });
      }

      // Auto-inject RAG collections if configured
      if (existingCheckpoint === null && manifest.spec.rag !== undefined) {
        const autoCols = manifest.spec.rag.collections.filter((col) => col.mode === "auto-inject");
        const colResults = await Promise.all(
          autoCols.map(async (col) => {
            const embStart = this.#clock.nowMs();
            const chunks = await this.#memoryFabric.retrieveGrounded(
              {
                collectionId: col.id,
                queryText: effectivePrompt,
                topK: col.topK,
                ...(col.rerankTopN !== undefined ? { rerankTopN: col.rerankTopN } : {}),
              },
              callerPrincipal,
            );
            this.#tracer.recordSpan({
              traceId,
              parentSpanId: rootSpanId,
              name: "embeddings",
              startTimeMs: embStart,
              attributes: {
                "gen_ai.system": "rag-hybrid",
                "gen_ai.request.model": col.embeddingProfile,
              },
            });
            const screened = await Promise.all(
              chunks.map(async (chunk) => {
                const retDecision = await this.#policyEngine.evaluateCheckpoint({
                  checkpoint: "retrieval",
                  actorNhi: manifest.spec.governance.nhiIdentity,
                  subjectUserId: callerPrincipal.userId,
                  tenantId: callerPrincipal.tenantId,
                  payload: chunk.content,
                });
                return { chunk, retDecision };
              }),
            );
            return screened;
          }),
        );
        for (const batch of colResults) {
          for (const item of batch) {
            policyDecisions.push(item.retDecision);
            if (item.retDecision.effect === "allow") {
              retrievedChunks.push(item.chunk);
            }
          }
        }
      }

      // Build initial or resumed working messages
      let messages: CanonicalMessage[] =
        existingCheckpoint !== null
          ? [...existingCheckpoint.messages]
          : [
              {
                role: "system",
                cacheBreakpoint: true,
                content: [
                  {
                    type: "text",
                    text:
                      manifest.spec.instructions.inlineSystemPrompt ??
                      `Agent ${manifest.metadata.name} (${manifest.spec.instructions.systemPromptRef})`,
                  },
                ],
              },
              ...(retrievedChunks.length > 0
                ? [
                    {
                      role: "system" as const,
                      content: [
                        {
                          type: "text" as const,
                          text: `Grounded context:\n${retrievedChunks.map((c) => `[cite:${c.chunkId}] ${c.content}`).join("\n")}`,
                        },
                      ],
                    },
                  ]
                : []),
              { role: "user", content: [{ type: "text", text: effectivePrompt }] },
            ];

      // Handle resumed HITL approval if checkpoint was paused_approval
      if (
        existingCheckpoint?.status === "paused_approval" &&
        existingCheckpoint.pendingApprovalTicketId !== undefined
      ) {
        const ticket = this.#hitlManager.getTicket(existingCheckpoint.pendingApprovalTicketId);
        if (ticket === undefined || ticket.status === "pending") {
          return this.#finalizeRun({
            runId,
            traceId,
            rootSpanId,
            rootStartMs,
            startPerfMs,
            manifest,
            tenantId: callerPrincipal.tenantId,
            executionPathUsed,
            status: "paused_approval",
            output: "",
            ...(ticket !== undefined ? { pendingApproval: ticket } : {}),
            modelFamily,
            stepsExecuted: stepIndex,
            costAccumulatedUsd,
            toolResults,
            policyDecisions,
            retrievedChunks,
            objective: effectivePrompt,
            ...(aiDisclosure !== undefined ? { aiDisclosure } : {}),
          });
        }
        if (ticket.status === "rejected") {
          return this.#finalizeRun({
            runId,
            traceId,
            rootSpanId,
            rootStartMs,
            startPerfMs,
            manifest,
            tenantId: callerPrincipal.tenantId,
            executionPathUsed,
            status: "canceled",
            output: "Tool action rejected by human approver.",
            modelFamily,
            stepsExecuted: stepIndex,
            costAccumulatedUsd,
            toolResults,
            policyDecisions,
            retrievedChunks,
            objective: effectivePrompt,
            ...(aiDisclosure !== undefined ? { aiDisclosure } : {}),
          });
        }

        if (ticket.sandboxSnapshotId !== undefined) {
          this.#sandboxManager?.resumeFromSnapshot(ticket.sandboxSnapshotId);
        }
        const toolDesc = this.#toolBroker.getTool(ticket.toolId);
        const approvedToolRes = await this.#dispatchToolWithDurability({
          runId,
          traceId,
          parentSpanId: rootSpanId,
          tenantId: callerPrincipal.tenantId,
          actorNhi: manifest.spec.governance.nhiIdentity,
          subjectUserId: callerPrincipal.userId,
          stepIndex: ticket.stepIndex,
          callId: ticket.callId,
          toolId: ticket.toolId,
          args: ticket.rawArguments,
          ...(toolDesc !== undefined ? { descriptor: toolDesc } : {}),
          signal: controller.signal,
          retentionDays: manifest.spec.governance.auditRetentionDays,
        });
        toolResults.push(approvedToolRes);
        messages.push({
          role: "tool",
          toolCallId: ticket.callId,
          content: [
            {
              type: "tool_result",
              callId: ticket.callId,
              toolId: ticket.toolId,
              output: approvedToolRes.ok ? approvedToolRes.output : approvedToolRes.error,
              isError: !approvedToolRes.ok,
            },
          ],
        });
        stepIndex += 1;
      }

      const loopOutcome = await this.#runAutonomousTurn({
        runId,
        traceId,
        rootSpanId,
        rootStartMs,
        startPerfMs,
        manifest,
        callerPrincipal,
        executionPathUsed,
        effectivePrompt,
        messages,
        toolResults,
        policyDecisions,
        retrievedChunks,
        costAccumulatedUsd,
        stepIndex,
        modelFamily,
        lastSnapshotId,
        availableTools: this.#toolBroker.listTools(),
        consecutiveIdenticalCallKey: "",
        consecutiveIdenticalCount: 0,
        finalAssistantText: "",
        controller,
        ...(aiDisclosure !== undefined ? { aiDisclosure } : {}),
        ...(input.simulateCrashAfterToolCall === true ? { simulateCrashAfterToolCall: true } : {}),
      });
      if (loopOutcome.earlyResult !== undefined) {
        return loopOutcome.earlyResult;
      }

      messages = loopOutcome.messages;
      stepIndex = loopOutcome.stepIndex;
      costAccumulatedUsd = loopOutcome.costAccumulatedUsd;
      modelFamily = loopOutcome.modelFamily;
      lastSnapshotId = loopOutcome.lastSnapshotId;
      const finalAssistantText = loopOutcome.finalAssistantText;

      // Egress policy check
      const egressDecision = await this.#policyEngine.evaluateCheckpoint({
        checkpoint: "egress",
        actorNhi: manifest.spec.governance.nhiIdentity,
        subjectUserId: callerPrincipal.userId,
        tenantId: callerPrincipal.tenantId,
        payload: finalAssistantText,
      });
      policyDecisions.push(egressDecision);
      const safeOutput =
        egressDecision.effect === "redact" && typeof egressDecision.redactedPayload === "string"
          ? egressDecision.redactedPayload
          : finalAssistantText;

      const c2paCredential: C2paCredential | undefined = manifest.metadata.compliance
        .c2paMarkingEnabled
        ? this.#c2paService.signArtifact({
            content: safeOutput,
            agentNhi: manifest.spec.governance.nhiIdentity,
            modelSnapshot: lastSnapshotId,
            mediaType: "text",
            ...(aiDisclosure !== undefined ? { disclosureNotice: aiDisclosure } : {}),
          })
        : undefined;

      if (executionPathUsed === "durable") {
        await this.#checkpointStore.save({
          runId,
          traceId,
          tenantId: callerPrincipal.tenantId,
          agentName: manifest.metadata.name,
          stepIndex,
          messages,
          toolResults,
          policyDecisions,
          retrievedChunks,
          costAccumulatedUsd,
          activeSkills: [],
          status: "completed",
          finalOutput: safeOutput,
          updatedAtMs: this.#clock.nowMs(),
        });
      }

      if (manifest.spec.memory?.episodic?.asyncConsolidation === true) {
        await this.#memoryFabric.enqueueConsolidation(runId, callerPrincipal.tenantId);
      }

      return this.#finalizeRun({
        runId,
        traceId,
        rootSpanId,
        rootStartMs,
        startPerfMs,
        manifest,
        tenantId: callerPrincipal.tenantId,
        executionPathUsed,
        status: "completed",
        output: safeOutput,
        ...(aiDisclosure !== undefined ? { aiDisclosure } : {}),
        ...(c2paCredential !== undefined ? { c2paCredential } : {}),
        modelFamily,
        stepsExecuted: stepIndex,
        costAccumulatedUsd,
        toolResults,
        policyDecisions,
        retrievedChunks,
        objective: effectivePrompt,
      });
    } finally {
      this.#activeRuns.delete(runId);
    }
  }

  async #runAutonomousTurn(state: {
    readonly runId: string;
    readonly traceId: string;
    readonly rootSpanId: string;
    readonly rootStartMs: number;
    readonly startPerfMs: number;
    readonly manifest: AgentSpecManifest;
    readonly callerPrincipal: AgentRunInput["callerPrincipal"];
    readonly executionPathUsed: "fast-path" | "durable";
    readonly effectivePrompt: string;
    readonly messages: CanonicalMessage[];
    readonly toolResults: ToolExecutionResult[];
    readonly policyDecisions: PolicyDecision[];
    readonly retrievedChunks: CitedChunk[];
    readonly costAccumulatedUsd: number;
    readonly stepIndex: number;
    readonly modelFamily: string;
    readonly lastSnapshotId: string;
    readonly availableTools: readonly ToolDescriptor[];
    readonly consecutiveIdenticalCallKey: string;
    readonly consecutiveIdenticalCount: number;
    readonly finalAssistantText: string;
    readonly controller: AbortController;
    readonly aiDisclosure?: string;
    readonly simulateCrashAfterToolCall?: boolean;
  }): Promise<{
    readonly earlyResult?: AgentRunResult;
    readonly messages: CanonicalMessage[];
    readonly stepIndex: number;
    readonly costAccumulatedUsd: number;
    readonly modelFamily: string;
    readonly lastSnapshotId: string;
    readonly finalAssistantText: string;
  }> {
    const { manifest, callerPrincipal } = state;
    let {
      messages,
      costAccumulatedUsd,
      stepIndex,
      modelFamily,
      lastSnapshotId,
      consecutiveIdenticalCallKey,
      consecutiveIdenticalCount,
      finalAssistantText,
    } = state;

    const loopKs = this.#killSwitch.checkBlocked({
      runId: state.runId,
      agentSpecRef: `${manifest.metadata.name}@${manifest.metadata.version}`,
      tenantId: callerPrincipal.tenantId,
    });
    if (loopKs !== null || state.controller.signal.aborted) {
      return {
        earlyResult: this.#finalizeRun({
          runId: state.runId,
          traceId: state.traceId,
          rootSpanId: state.rootSpanId,
          rootStartMs: state.rootStartMs,
          startPerfMs: state.startPerfMs,
          manifest,
          tenantId: callerPrincipal.tenantId,
          executionPathUsed: state.executionPathUsed,
          status: "canceled",
          output: finalAssistantText,
          modelFamily,
          stepsExecuted: stepIndex,
          costAccumulatedUsd,
          toolResults: state.toolResults,
          policyDecisions: state.policyDecisions,
          retrievedChunks: state.retrievedChunks,
          objective: state.effectivePrompt,
          errorCode: "KILL_SWITCH_ACTIVE",
          errorMessage: loopKs?.reason ?? "Run aborted.",
          ...(state.aiDisclosure !== undefined ? { aiDisclosure: state.aiDisclosure } : {}),
        }),
        messages,
        stepIndex,
        costAccumulatedUsd,
        modelFamily,
        lastSnapshotId,
        finalAssistantText,
      };
    }

    if (stepIndex >= manifest.spec.runtime.maxSteps) {
      return {
        earlyResult: this.#finalizeRun({
          runId: state.runId,
          traceId: state.traceId,
          rootSpanId: state.rootSpanId,
          rootStartMs: state.rootStartMs,
          startPerfMs: state.startPerfMs,
          manifest,
          tenantId: callerPrincipal.tenantId,
          executionPathUsed: state.executionPathUsed,
          status: "failed",
          output: finalAssistantText,
          modelFamily,
          stepsExecuted: stepIndex,
          costAccumulatedUsd,
          toolResults: state.toolResults,
          policyDecisions: state.policyDecisions,
          retrievedChunks: state.retrievedChunks,
          objective: state.effectivePrompt,
          errorCode: "MAX_STEPS_EXCEEDED",
          errorMessage: `Exceeded maxSteps ceiling (${manifest.spec.runtime.maxSteps}).`,
          ...(state.aiDisclosure !== undefined ? { aiDisclosure: state.aiDisclosure } : {}),
        }),
        messages,
        stepIndex,
        costAccumulatedUsd,
        modelFamily,
        lastSnapshotId,
        finalAssistantText,
      };
    }

    const wallElapsedSec = (performance.now() - state.startPerfMs) / 1000;
    if (wallElapsedSec > manifest.spec.runtime.maxWallClockSeconds) {
      return {
        earlyResult: this.#finalizeRun({
          runId: state.runId,
          traceId: state.traceId,
          rootSpanId: state.rootSpanId,
          rootStartMs: state.rootStartMs,
          startPerfMs: state.startPerfMs,
          manifest,
          tenantId: callerPrincipal.tenantId,
          executionPathUsed: state.executionPathUsed,
          status: "failed",
          output: finalAssistantText,
          modelFamily,
          stepsExecuted: stepIndex,
          costAccumulatedUsd,
          toolResults: state.toolResults,
          policyDecisions: state.policyDecisions,
          retrievedChunks: state.retrievedChunks,
          objective: state.effectivePrompt,
          errorCode: "MAX_WALL_CLOCK_EXCEEDED",
          errorMessage: `Exceeded maxWallClockSeconds (${manifest.spec.runtime.maxWallClockSeconds}s).`,
          ...(state.aiDisclosure !== undefined ? { aiDisclosure: state.aiDisclosure } : {}),
        }),
        messages,
        stepIndex,
        costAccumulatedUsd,
        modelFamily,
        lastSnapshotId,
        finalAssistantText,
      };
    }

    const remainingBudget = manifest.spec.runtime.maxCostUsd - costAccumulatedUsd;
    if (remainingBudget <= 0) {
      return {
        earlyResult: this.#finalizeRun({
          runId: state.runId,
          traceId: state.traceId,
          rootSpanId: state.rootSpanId,
          rootStartMs: state.rootStartMs,
          startPerfMs: state.startPerfMs,
          manifest,
          tenantId: callerPrincipal.tenantId,
          executionPathUsed: state.executionPathUsed,
          status: "failed",
          output: finalAssistantText,
          modelFamily,
          stepsExecuted: stepIndex,
          costAccumulatedUsd,
          toolResults: state.toolResults,
          policyDecisions: state.policyDecisions,
          retrievedChunks: state.retrievedChunks,
          objective: state.effectivePrompt,
          errorCode: "BUDGET_EXCEEDED",
          errorMessage: `Exceeded maxCostUsd ($${manifest.spec.runtime.maxCostUsd}).`,
          ...(state.aiDisclosure !== undefined ? { aiDisclosure: state.aiDisclosure } : {}),
        }),
        messages,
        stepIndex,
        costAccumulatedUsd,
        modelFamily,
        lastSnapshotId,
        finalAssistantText,
      };
    }

    const workingCfg = manifest.spec.memory?.working;
    if (workingCfg !== undefined) {
      const compacted = this.#memoryFabric.working.compact({
        tenantId: callerPrincipal.tenantId,
        userId: callerPrincipal.userId,
        messages,
        compactionThresholdTokens: workingCfg.compactionThresholdTokens,
        externalizeToolOutputsAboveBytes: workingCfg.externalizeToolOutputsAboveBytes,
        preservePrefixCache: workingCfg.preservePrefixCache,
      });
      messages = [...compacted.messages];
    }

    const chatStartMs = this.#clock.nowMs();
    let turnText = "";
    let turnInputTokens = 0;
    let turnOutputTokens = 0;
    let turnErrorCode: string | undefined;
    let turnErrorMsg: string | undefined;
    const turnToolCalls: Array<{
      readonly callId: string;
      readonly toolId: string;
      readonly arguments: Readonly<Record<string, unknown>>;
    }> = [];

    for await (const chunk of this.#modelGateway.invoke(
      {
        runId: state.runId,
        tenantId: callerPrincipal.tenantId,
        capabilityProfile: manifest.spec.modelPolicy.capabilityProfile,
        ...(manifest.spec.modelPolicy.fallbackProfiles !== undefined
          ? { fallbackProfiles: manifest.spec.modelPolicy.fallbackProfiles }
          : {}),
        messages,
        ...(state.availableTools.length > 0 ? { tools: state.availableTools } : {}),
        ...(manifest.spec.modelPolicy.reasoning !== undefined
          ? { reasoning: manifest.spec.modelPolicy.reasoning }
          : {}),
        ...(manifest.spec.modelPolicy.promptCaching !== undefined
          ? { promptCaching: manifest.spec.modelPolicy.promptCaching }
          : {}),
        dataResidencyRegions: manifest.metadata.compliance.dataResidencyRegions,
        zdrProvidersOnly: manifest.metadata.compliance.zdrProvidersOnly,
        maxCostRemainingUsd: remainingBudget,
      },
      state.controller.signal,
    )) {
      if (chunk.providerFamily !== undefined) {
        modelFamily = chunk.providerFamily;
      }
      if (chunk.snapshotId !== undefined) {
        lastSnapshotId = chunk.snapshotId;
      }
      if (chunk.type === "text_delta" && chunk.textDelta !== undefined) {
        turnText += chunk.textDelta;
        this.#agUi.emit({
          type: "TEXT_MESSAGE_CONTENT",
          runId: state.runId,
          delta: chunk.textDelta,
          timestampMs: this.#clock.nowMs(),
        });
      } else if (chunk.type === "tool_call" && chunk.toolCall !== undefined) {
        turnToolCalls.push(chunk.toolCall);
      } else if (chunk.type === "usage" && chunk.usage !== undefined) {
        turnInputTokens += chunk.usage.inputTokens + chunk.usage.cachedInputTokens;
        turnOutputTokens += chunk.usage.outputTokens;
        costAccumulatedUsd = Number((costAccumulatedUsd + chunk.usage.costUsd).toFixed(8));
      } else if (chunk.type === "error") {
        turnErrorCode = chunk.errorCode ?? "FATAL_BUSINESS_ERROR";
        turnErrorMsg = chunk.errorMessage ?? "Model inference error.";
      }
    }

    const chatSpan = this.#tracer.recordSpan({
      traceId: state.traceId,
      parentSpanId: state.rootSpanId,
      name: "chat",
      startTimeMs: chatStartMs,
      status: turnErrorCode === undefined ? "ok" : "error",
      attributes: {
        "gen_ai.system": modelFamily,
        "gen_ai.request.model": lastSnapshotId,
        "gen_ai.usage.input_tokens": turnInputTokens,
        "gen_ai.usage.output_tokens": turnOutputTokens,
      },
      rawPayload: turnText,
    });

    this.#auditLedger.record({
      tenantId: callerPrincipal.tenantId,
      runId: state.runId,
      actorNhi: manifest.spec.governance.nhiIdentity,
      subjectUserId: callerPrincipal.userId,
      eventType: "model_invocation",
      payload: {
        modelFamily,
        snapshotId: lastSnapshotId,
        inputTokens: turnInputTokens,
        outputTokens: turnOutputTokens,
      },
      summary: `Model turn step=${stepIndex}`,
      retentionDays: manifest.spec.governance.auditRetentionDays,
    });

    if (turnErrorCode !== undefined) {
      return {
        earlyResult: this.#finalizeRun({
          runId: state.runId,
          traceId: state.traceId,
          rootSpanId: state.rootSpanId,
          rootStartMs: state.rootStartMs,
          startPerfMs: state.startPerfMs,
          manifest,
          tenantId: callerPrincipal.tenantId,
          executionPathUsed: state.executionPathUsed,
          status: "failed",
          output: finalAssistantText,
          modelFamily,
          stepsExecuted: stepIndex + 1,
          costAccumulatedUsd,
          toolResults: state.toolResults,
          policyDecisions: state.policyDecisions,
          retrievedChunks: state.retrievedChunks,
          objective: state.effectivePrompt,
          errorCode: turnErrorCode,
          errorMessage: turnErrorMsg ?? "Inference error",
          ...(state.aiDisclosure !== undefined ? { aiDisclosure: state.aiDisclosure } : {}),
        }),
        messages,
        stepIndex: stepIndex + 1,
        costAccumulatedUsd,
        modelFamily,
        lastSnapshotId,
        finalAssistantText,
      };
    }

    stepIndex += 1;
    if (turnText.length > 0) {
      finalAssistantText = turnText;
    }

    if (turnToolCalls.length === 0) {
      this.#driftClassifier.classifyAndAttach({
        objective: state.effectivePrompt,
        userMessage: state.effectivePrompt,
        assistantResponse: finalAssistantText,
        retrievedChunks: state.retrievedChunks,
        tracer: this.#tracer,
        spanId: chatSpan.spanId,
      });
      messages.push({ role: "assistant", content: [{ type: "text", text: finalAssistantText }] });
      return {
        messages,
        stepIndex,
        costAccumulatedUsd,
        modelFamily,
        lastSnapshotId,
        finalAssistantText,
      };
    }

    messages.push({
      role: "assistant",
      content: turnToolCalls.map((call) => ({
        type: "tool_call" as const,
        callId: call.callId,
        toolId: call.toolId,
        arguments: call.arguments,
      })),
    });

    const maxIdentical = manifest.spec.runtime.loopDetection?.maxIdenticalToolCalls ?? 3;
    const loopAction = manifest.spec.runtime.loopDetection?.action ?? "escalate-human";

    const toolStopResult = await turnToolCalls.reduce<Promise<AgentRunResult | null>>(
      async (prevPromise, call) => {
        const existingStop = await prevPromise;
        if (existingStop !== null) {
          return existingStop;
        }
        const signatureKey = `${call.toolId}:${JSON.stringify(call.arguments)}`;
        if (signatureKey === consecutiveIdenticalCallKey) {
          consecutiveIdenticalCount += 1;
        } else {
          consecutiveIdenticalCallKey = signatureKey;
          consecutiveIdenticalCount = 1;
        }
        if (consecutiveIdenticalCount >= maxIdentical) {
          return this.#finalizeRun({
            runId: state.runId,
            traceId: state.traceId,
            rootSpanId: state.rootSpanId,
            rootStartMs: state.rootStartMs,
            startPerfMs: state.startPerfMs,
            manifest,
            tenantId: callerPrincipal.tenantId,
            executionPathUsed: state.executionPathUsed,
            status: loopAction === "escalate-human" ? "escalated" : "failed",
            output: finalAssistantText,
            modelFamily,
            stepsExecuted: stepIndex,
            costAccumulatedUsd,
            toolResults: state.toolResults,
            policyDecisions: state.policyDecisions,
            retrievedChunks: state.retrievedChunks,
            objective: state.effectivePrompt,
            errorCode: "LOOP_DETECTED",
            errorMessage: `Detected ${consecutiveIdenticalCount} consecutive identical calls to "${call.toolId}".`,
            ...(state.aiDisclosure !== undefined ? { aiDisclosure: state.aiDisclosure } : {}),
          });
        }

        const descriptor = this.#toolBroker.getTool(call.toolId);
        const toolDecision = await this.#policyEngine.evaluateCheckpoint({
          checkpoint: "tool_dispatch",
          actorNhi: manifest.spec.governance.nhiIdentity,
          subjectUserId: callerPrincipal.userId,
          tenantId: callerPrincipal.tenantId,
          payload: call.arguments,
          ...(descriptor !== undefined ? { tool: descriptor } : {}),
        });
        state.policyDecisions.push(toolDecision);

        if (toolDecision.effect === "deny") {
          const deniedResult: ToolExecutionResult = {
            ok: false,
            toolId: call.toolId,
            callId: call.callId,
            error: {
              category: "PERMISSION_DENIED",
              message: toolDecision.reason,
              retryable: false,
            },
            durationMs: 0,
          };
          state.toolResults.push(deniedResult);
          messages.push({
            role: "tool",
            toolCallId: call.callId,
            content: [
              {
                type: "tool_result",
                callId: call.callId,
                toolId: call.toolId,
                output: deniedResult.error,
                isError: true,
              },
            ],
          });
          return null;
        }

        if (toolDecision.effect === "require_approval") {
          let sandboxSnapshotId: string | undefined;
          if (manifest.spec.sandbox?.enabled === true && this.#sandboxManager !== undefined) {
            const sbxRes = this.#sandboxManager.acquireSandbox({
              tenantId: callerPrincipal.tenantId,
              runId: state.runId,
              computeIsolation:
                manifest.spec.sandbox.computeIsolation === "shared-container"
                  ? "firecracker-microvm"
                  : manifest.spec.sandbox.computeIsolation,
              allowedDomains: manifest.spec.sandbox.networkEgress.allowedDomains,
              defaultEgressPolicy: manifest.spec.sandbox.networkEgress.defaultPolicy,
            });
            if (sbxRes.ok) {
              const snapRes = this.#sandboxManager.pauseAndSnapshot(sbxRes.value.sandboxId);
              if (snapRes.ok) {
                sandboxSnapshotId = snapRes.value.snapshot.snapshotId;
              }
            }
          }

          const ticket: HitlApprovalTicket = this.#hitlManager.createTicket({
            runId: state.runId,
            tenantId: callerPrincipal.tenantId,
            stepIndex,
            callId: call.callId,
            toolId: call.toolId,
            rawArguments: call.arguments,
            impactSummary: toolDecision.reason,
            ...(sandboxSnapshotId !== undefined ? { sandboxSnapshotId } : {}),
          });

          this.#agUi.emit({
            type: "APPROVAL_REQUIRED",
            runId: state.runId,
            ticketId: ticket.ticketId,
            toolId: call.toolId,
            rawArguments: call.arguments,
            impactSummary: ticket.impactSummary,
            timestampMs: this.#clock.nowMs(),
          });

          await this.#checkpointStore.save({
            runId: state.runId,
            traceId: state.traceId,
            tenantId: callerPrincipal.tenantId,
            agentName: manifest.metadata.name,
            stepIndex,
            messages,
            toolResults: state.toolResults,
            policyDecisions: state.policyDecisions,
            retrievedChunks: state.retrievedChunks,
            costAccumulatedUsd,
            activeSkills: [],
            ...(sandboxSnapshotId !== undefined ? { sandboxSnapshotId } : {}),
            pendingApprovalTicketId: ticket.ticketId,
            status: "paused_approval",
            updatedAtMs: this.#clock.nowMs(),
          });

          return this.#finalizeRun({
            runId: state.runId,
            traceId: state.traceId,
            rootSpanId: state.rootSpanId,
            rootStartMs: state.rootStartMs,
            startPerfMs: state.startPerfMs,
            manifest,
            tenantId: callerPrincipal.tenantId,
            executionPathUsed: "durable",
            status: "paused_approval",
            output: "",
            pendingApproval: ticket,
            modelFamily,
            stepsExecuted: stepIndex,
            costAccumulatedUsd,
            toolResults: state.toolResults,
            policyDecisions: state.policyDecisions,
            retrievedChunks: state.retrievedChunks,
            objective: state.effectivePrompt,
            ...(state.aiDisclosure !== undefined ? { aiDisclosure: state.aiDisclosure } : {}),
          });
        }

        const toolRes = await this.#dispatchToolWithDurability({
          runId: state.runId,
          traceId: state.traceId,
          parentSpanId: state.rootSpanId,
          tenantId: callerPrincipal.tenantId,
          actorNhi: manifest.spec.governance.nhiIdentity,
          subjectUserId: callerPrincipal.userId,
          stepIndex,
          callId: call.callId,
          toolId: call.toolId,
          args: call.arguments,
          ...(descriptor !== undefined ? { descriptor } : {}),
          signal: state.controller.signal,
          retentionDays: manifest.spec.governance.auditRetentionDays,
          ...(state.simulateCrashAfterToolCall === true
            ? { simulateCrashAfterDispatch: true }
            : {}),
        });

        if (toolRes.error?.message === "NEEDS_RECONCILIATION") {
          return this.#finalizeRun({
            runId: state.runId,
            traceId: state.traceId,
            rootSpanId: state.rootSpanId,
            rootStartMs: state.rootStartMs,
            startPerfMs: state.startPerfMs,
            manifest,
            tenantId: callerPrincipal.tenantId,
            executionPathUsed: "durable",
            status: "escalated",
            output: "",
            modelFamily,
            stepsExecuted: stepIndex,
            costAccumulatedUsd,
            toolResults: state.toolResults,
            policyDecisions: state.policyDecisions,
            retrievedChunks: state.retrievedChunks,
            objective: state.effectivePrompt,
            errorCode: "NEEDS_RECONCILIATION",
            errorMessage: `Non-idempotent write tool "${call.toolId}" experienced an uncertain worker crash; escalated for human reconciliation.`,
            ...(state.aiDisclosure !== undefined ? { aiDisclosure: state.aiDisclosure } : {}),
          });
        }

        state.toolResults.push(toolRes);
        messages.push({
          role: "tool",
          toolCallId: call.callId,
          content: [
            {
              type: "tool_result",
              callId: call.callId,
              toolId: call.toolId,
              output: toolRes.ok ? toolRes.output : toolRes.error,
              isError: !toolRes.ok,
            },
          ],
        });

        if (state.executionPathUsed === "durable") {
          await this.#checkpointStore.save({
            runId: state.runId,
            traceId: state.traceId,
            tenantId: callerPrincipal.tenantId,
            agentName: manifest.metadata.name,
            stepIndex,
            messages,
            toolResults: state.toolResults,
            policyDecisions: state.policyDecisions,
            retrievedChunks: state.retrievedChunks,
            costAccumulatedUsd,
            activeSkills: [],
            status: "running",
            updatedAtMs: this.#clock.nowMs(),
          });
        }
        return null;
      },
      Promise.resolve(null),
    );

    if (toolStopResult !== null) {
      return {
        earlyResult: toolStopResult,
        messages,
        stepIndex,
        costAccumulatedUsd,
        modelFamily,
        lastSnapshotId,
        finalAssistantText,
      };
    }

    return this.#runAutonomousTurn({
      ...state,
      messages,
      stepIndex,
      costAccumulatedUsd,
      modelFamily,
      lastSnapshotId,
      consecutiveIdenticalCallKey,
      consecutiveIdenticalCount,
      finalAssistantText,
    });
  }

  #selectExecutionPath(manifest: AgentSpecManifest): "fast-path" | "durable" {
    if (manifest.spec.archetype !== "reactive-assistant") {
      return "durable";
    }
    const hasSideEffectTools = this.#toolBroker
      .listTools()
      .some((tool) => tool.sideEffectClass === "write" || tool.sideEffectClass === "destructive");
    if (hasSideEffectTools || manifest.spec.runtime.executionPath === "durable") {
      return "durable";
    }
    return "fast-path";
  }

  async #dispatchToolWithDurability(input: {
    readonly runId: string;
    readonly traceId: string;
    readonly parentSpanId: string;
    readonly tenantId: string;
    readonly actorNhi: string;
    readonly subjectUserId: string;
    readonly stepIndex: number;
    readonly callId: string;
    readonly toolId: string;
    readonly args: Readonly<Record<string, unknown>>;
    readonly descriptor?: ToolDescriptor;
    readonly signal: AbortSignal;
    readonly retentionDays: number;
    readonly simulateCrashAfterDispatch?: boolean;
  }): Promise<ToolExecutionResult> {
    const isSideEffect =
      input.descriptor !== undefined &&
      (input.descriptor.sideEffectClass === "write" ||
        input.descriptor.sideEffectClass === "destructive");
    const idempotencyKey = isSideEffect
      ? IdempotencyLedger.deriveKey({
          tenantId: input.tenantId,
          runId: input.runId,
          stepIndex: input.stepIndex,
          toolCallId: input.callId,
        })
      : undefined;

    if (idempotencyKey !== undefined) {
      if (this.#idempotencyLedger.needsHumanReconciliation(idempotencyKey)) {
        return {
          ok: false,
          toolId: input.toolId,
          callId: input.callId,
          idempotencyKey,
          error: {
            category: "FATAL_BUSINESS_ERROR",
            message: "NEEDS_RECONCILIATION",
            retryable: false,
          },
          durationMs: 0,
        };
      }
      const cached = this.#idempotencyLedger.getCommitted(idempotencyKey);
      if (cached !== undefined) {
        return cached;
      }
      if (input.descriptor?.nonIdempotentWrite === true) {
        this.#idempotencyLedger.markDispatchedNonIdempotent(idempotencyKey);
      }
    }

    this.#agUi.emit({
      type: "TOOL_CALL_START",
      runId: input.runId,
      callId: input.callId,
      toolId: input.toolId,
      timestampMs: this.#clock.nowMs(),
    });

    const toolStartMs = this.#clock.nowMs();
    const result = await this.#toolBroker.invoke({
      runId: input.runId,
      tenantId: input.tenantId,
      actorNhi: input.actorNhi,
      subjectUserId: input.subjectUserId,
      callId: input.callId,
      toolId: input.toolId,
      arguments: input.args,
      ...(idempotencyKey !== undefined ? { idempotencyKey } : {}),
      signal: input.signal,
    });

    if (
      input.simulateCrashAfterDispatch === true &&
      input.descriptor?.nonIdempotentWrite === true
    ) {
      throw new Error("Simulated worker crash after non-idempotent write dispatch.");
    }

    if (idempotencyKey !== undefined && result.ok) {
      this.#idempotencyLedger.commit(idempotencyKey, result);
    }

    this.#tracer.recordSpan({
      traceId: input.traceId,
      parentSpanId: input.parentSpanId,
      name: "execute_tool",
      startTimeMs: toolStartMs,
      status: result.ok ? "ok" : "error",
      attributes: {
        "gen_ai.tool.name": input.toolId,
        "gen_ai.tool.call.id": input.callId,
        "gen_ai.system": "tool-broker",
      },
    });

    this.#auditLedger.record({
      tenantId: input.tenantId,
      runId: input.runId,
      actorNhi: input.actorNhi,
      subjectUserId: input.subjectUserId,
      eventType: "tool_action",
      payload: { toolId: input.toolId, callId: input.callId, ok: result.ok, idempotencyKey },
      summary: `Executed tool ${input.toolId} (ok=${result.ok})`,
      retentionDays: input.retentionDays,
    });

    this.#agUi.emit({
      type: "TOOL_CALL_END",
      runId: input.runId,
      callId: input.callId,
      toolId: input.toolId,
      ok: result.ok,
      timestampMs: this.#clock.nowMs(),
    });

    return result;
  }

  async #executeWorkflowDag(
    runId: string,
    traceId: string,
    parentSpanId: string,
    manifest: AgentSpecManifest,
    tenantId: string,
    nodes: readonly WorkflowDagNode[],
    signal: AbortSignal,
  ): Promise<Readonly<Record<string, unknown>>> {
    const outputs = new Map<string, unknown>();
    const remaining = new Map(nodes.map((node) => [node.id, node]));
    await this.#runDagWave(
      runId,
      traceId,
      parentSpanId,
      manifest,
      tenantId,
      remaining,
      outputs,
      signal,
    );
    return Object.fromEntries(outputs.entries());
  }

  async #runDagWave(
    runId: string,
    traceId: string,
    parentSpanId: string,
    manifest: AgentSpecManifest,
    tenantId: string,
    remaining: Map<string, WorkflowDagNode>,
    outputs: Map<string, unknown>,
    signal: AbortSignal,
  ): Promise<void> {
    if (remaining.size === 0) {
      return;
    }
    const ready = [...remaining.values()].filter((node) =>
      node.dependsOn.every((dep) => outputs.has(dep)),
    );
    if (ready.length === 0) {
      throw new Error("Workflow DAG contains an unresolvable dependency cycle.");
    }

    const batchResults = await Promise.all(
      ready.map(async (node) => {
        const nodeCtrl = new AbortController();
        const timer = setTimeout(() => {
          nodeCtrl.abort();
        }, node.timeoutMs);
        const onParentAbort = (): void => {
          nodeCtrl.abort();
        };
        signal.addEventListener("abort", onParentAbort, { once: true });
        const startMs = this.#clock.nowMs();
        try {
          const depInputs: Record<string, unknown> = {};
          for (const dep of node.dependsOn) {
            depInputs[dep] = outputs.get(dep);
          }
          const out = await node.execute(depInputs, nodeCtrl.signal);
          if (node.outputSchema !== undefined) {
            const findings = this.#guardrails.validateJsonSchema(out, node.outputSchema);
            if (findings.length > 0) {
              throw new Error(
                `DAG node "${node.id}" output failed JSON Schema validation: ${findings.map((f) => f.detail).join("; ")}`,
              );
            }
          }
          this.#tracer.recordSpan({
            traceId,
            parentSpanId,
            name: "execute_tool",
            startTimeMs: startMs,
            attributes: {
              "gen_ai.tool.name": `dag_node:${node.id}`,
              "gen_ai.tool.call.id": `${runId}:${node.id}`,
              "gen_ai.system": "workflow-dag",
            },
          });
          return { id: node.id, out };
        } finally {
          clearTimeout(timer);
          signal.removeEventListener("abort", onParentAbort);
        }
      }),
    );

    for (const item of batchResults) {
      outputs.set(item.id, item.out);
      remaining.delete(item.id);
    }

    await this.#checkpointStore.save({
      runId,
      traceId,
      tenantId,
      agentName: manifest.metadata.name,
      stepIndex: outputs.size,
      messages: [],
      toolResults: [],
      policyDecisions: [],
      retrievedChunks: [],
      costAccumulatedUsd: 0,
      activeSkills: [],
      status: "running",
      updatedAtMs: this.#clock.nowMs(),
    });

    await this.#runDagWave(
      runId,
      traceId,
      parentSpanId,
      manifest,
      tenantId,
      remaining,
      outputs,
      signal,
    );
  }

  #finalizeRun(input: {
    readonly runId: string;
    readonly traceId: string;
    readonly rootSpanId: string;
    readonly rootStartMs: number;
    readonly startPerfMs: number;
    readonly manifest: AgentSpecManifest;
    readonly tenantId: string;
    readonly executionPathUsed: "fast-path" | "durable";
    readonly status: AgentRunResult["status"];
    readonly output: string;
    readonly aiDisclosure?: string;
    readonly c2paCredential?: C2paCredential;
    readonly pendingApproval?: HitlApprovalTicket;
    readonly errorCode?: string;
    readonly errorMessage?: string;
    readonly modelFamily: string;
    readonly stepsExecuted: number;
    readonly costAccumulatedUsd: number;
    readonly toolResults: readonly ToolExecutionResult[];
    readonly policyDecisions: readonly PolicyDecision[];
    readonly retrievedChunks: readonly CitedChunk[];
    readonly objective: string;
  }): AgentRunResult {
    this.#tracer.recordSpan({
      traceId: input.traceId,
      spanId: input.rootSpanId,
      name: "invoke_agent",
      startTimeMs: input.rootStartMs,
      status: input.status === "failed" ? "error" : "ok",
      attributes: {
        "gen_ai.agent.name": input.manifest.metadata.name,
        "gen_ai.system": input.modelFamily,
      },
    });

    if (input.errorCode !== undefined) {
      this.#agUi.emit({
        type: "RUN_ERROR",
        runId: input.runId,
        code: input.errorCode,
        message: input.errorMessage ?? input.errorCode,
        timestampMs: this.#clock.nowMs(),
      });
    }
    this.#agUi.emit({
      type: "RUN_FINISHED",
      runId: input.runId,
      status: input.status,
      timestampMs: this.#clock.nowMs(),
    });

    const trajectory: TrajectoryRecord = {
      runId: input.runId,
      traceId: input.traceId,
      tenantId: input.tenantId,
      agentName: input.manifest.metadata.name,
      archetype: input.manifest.spec.archetype,
      modelFamily: input.modelFamily,
      capabilityProfile: input.manifest.spec.modelPolicy.capabilityProfile,
      objective: input.objective,
      finalOutput: input.output,
      status: input.status,
      stepsExecuted: input.stepsExecuted,
      totalLatencyMs: Number((performance.now() - input.startPerfMs).toFixed(3)),
      totalCostUsd: input.costAccumulatedUsd,
      toolCalls: input.toolResults,
      policyDecisions: input.policyDecisions,
      retrievedChunks: input.retrievedChunks,
      spans: this.#tracer.getSpans(input.traceId),
    };

    return {
      runId: input.runId,
      traceId: input.traceId,
      executionPathUsed: input.executionPathUsed,
      status: input.status,
      output: input.output,
      ...(input.aiDisclosure !== undefined ? { aiDisclosure: input.aiDisclosure } : {}),
      ...(input.c2paCredential !== undefined ? { c2paCredential: input.c2paCredential } : {}),
      ...(input.pendingApproval !== undefined ? { pendingApproval: input.pendingApproval } : {}),
      ...(input.errorCode !== undefined ? { errorCode: input.errorCode } : {}),
      ...(input.errorMessage !== undefined ? { errorMessage: input.errorMessage } : {}),
      trajectory,
    };
  }
}
