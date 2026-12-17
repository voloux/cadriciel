import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import { createAgentError, err, ok, SystemClock } from "../../contracts/index.js";

import type {
  AgentPlatformError,
  ClockPort,
  HandoffEnvelope,
  Result,
} from "../../contracts/index.js";
import type { A2aAgentCard } from "../types/a2a_agent_card.js";
import type { A2aTaskRecord } from "../types/a2a_task_record.js";

export class A2aProtocolBus {
  readonly #cards = new Map<string, A2aAgentCard>();
  readonly #handlers = new Map<
    string,
    (
      envelope: HandoffEnvelope,
      signal: AbortSignal,
    ) => Promise<{
      readonly artifacts: ReadonlyArray<{
        readonly uri: string;
        readonly mimeType: string;
        readonly content: unknown;
      }>;
    }>
  >();
  readonly #tasks = new Map<string, A2aTaskRecord>();
  readonly #childTasksByParent = new Map<string, Set<string>>();
  readonly #activeControllers = new Map<string, AbortController>();
  readonly #signingKey: Buffer;
  readonly #clock: ClockPort;
  #taskSeq = 0;

  constructor(options?: { readonly signingKey?: string | Buffer; readonly clock?: ClockPort }) {
    if (options?.signingKey === undefined) {
      this.#signingKey = randomBytes(32);
    } else if (Buffer.isBuffer(options.signingKey)) {
      this.#signingKey = options.signingKey;
    } else {
      this.#signingKey = Buffer.from(options.signingKey, "utf8");
    }
    this.#clock = options?.clock ?? new SystemClock();
  }

  signAgentCard(unsigned: Omit<A2aAgentCard, "signature">): A2aAgentCard {
    const signature = createHmac("sha256", this.#signingKey)
      .update(JSON.stringify(unsigned))
      .digest("hex");
    return { ...unsigned, signature };
  }

  registerAgent(
    card: A2aAgentCard,
    handler: (
      envelope: HandoffEnvelope,
      signal: AbortSignal,
    ) => Promise<{
      readonly artifacts: ReadonlyArray<{
        readonly uri: string;
        readonly mimeType: string;
        readonly content: unknown;
      }>;
    }>,
  ): Result<A2aAgentCard, AgentPlatformError> {
    if (!this.verifyAgentCard(card)) {
      return err(
        createAgentError(
          "PERMISSION_DENIED",
          `A2A Agent Card for "${card.agentId}" failed signature or mTLS/NHI verification.`,
        ),
      );
    }
    this.#cards.set(card.agentId, card);
    this.#handlers.set(card.agentId, handler);
    return ok(card);
  }

  verifyAgentCard(card: A2aAgentCard): boolean {
    if (
      card.mtlsThumbprint.trim().length === 0 ||
      (!card.nhiIdentity.startsWith("spiffe://") && !card.nhiIdentity.startsWith("oidc://"))
    ) {
      return false;
    }
    const { signature, ...unsigned } = card;
    const expected = createHmac("sha256", this.#signingKey)
      .update(JSON.stringify(unsigned))
      .digest("hex");
    const sigBuf = Buffer.from(signature, "hex");
    const expBuf = Buffer.from(expected, "hex");
    return sigBuf.length === expBuf.length && timingSafeEqual(sigBuf, expBuf);
  }

  discoverAgents(capability?: string): readonly A2aAgentCard[] {
    const all = [...this.#cards.values()];
    return capability === undefined
      ? all
      : all.filter((card) => card.capabilities.includes(capability));
  }

  async delegateTask(input: {
    readonly targetAgentId: string;
    readonly envelope: HandoffEnvelope;
    readonly callerScopes: readonly string[];
    readonly callerRemainingBudgetUsd: number;
    readonly callerDeadlineEpochMs: number;
    readonly maxDelegationDepth: number;
  }): Promise<Result<A2aTaskRecord, AgentPlatformError>> {
    const card = this.#cards.get(input.targetAgentId);
    const handler = this.#handlers.get(input.targetAgentId);
    if (card === undefined || handler === undefined) {
      return err(
        createAgentError("NOT_FOUND", `Remote A2A agent "${input.targetAgentId}" not registered.`),
      );
    }

    if (input.envelope.delegationDepth > input.maxDelegationDepth) {
      return err(
        createAgentError(
          "POLICY_DENIED",
          `Delegation depth ${input.envelope.delegationDepth} exceeds maxDelegationDepth (${input.maxDelegationDepth}).`,
        ),
      );
    }
    if (input.envelope.visitedAgents.includes(input.targetAgentId)) {
      return err(
        createAgentError(
          "CYCLE_DETECTED",
          `A2A delegation cycle detected: "${input.targetAgentId}" is already in visitedAgents.`,
        ),
      );
    }

    const callerScopeSet = new Set(input.callerScopes);
    for (const scope of input.envelope.attenuatedScopes) {
      if (!callerScopeSet.has(scope)) {
        return err(
          createAgentError(
            "PERMISSION_DENIED",
            `Handoff scope "${scope}" violates strict-subset permission attenuation.`,
          ),
        );
      }
    }
    if (input.envelope.remainingBudgetUsd > input.callerRemainingBudgetUsd) {
      return err(
        createAgentError(
          "BUDGET_EXCEEDED",
          `Child budget ($${input.envelope.remainingBudgetUsd}) exceeds parent remaining budget ($${input.callerRemainingBudgetUsd}).`,
        ),
      );
    }
    if (input.envelope.deadlineEpochMs > input.callerDeadlineEpochMs) {
      return err(
        createAgentError(
          "VALIDATION_ERROR",
          "Child deadlineEpochMs cannot exceed parent run deadline.",
        ),
      );
    }

    this.#taskSeq += 1;
    const taskId = `a2a_task_${String(this.#taskSeq).padStart(6, "0")}`;
    const nowMs = this.#clock.nowMs();
    const record: A2aTaskRecord = {
      taskId,
      contextId: `ctx_${input.envelope.parentRunId}`,
      targetAgentId: input.targetAgentId,
      envelope: input.envelope,
      status: "working",
      artifacts: [],
      createdAtMs: nowMs,
      updatedAtMs: nowMs,
    };
    this.#tasks.set(taskId, record);

    const children = this.#childTasksByParent.get(input.envelope.parentRunId) ?? new Set<string>();
    children.add(taskId);
    this.#childTasksByParent.set(input.envelope.parentRunId, children);

    const controller = new AbortController();
    this.#activeControllers.set(taskId, controller);

    try {
      const output = await handler(
        {
          ...input.envelope,
          visitedAgents: [...input.envelope.visitedAgents, input.targetAgentId],
        },
        controller.signal,
      );
      if (controller.signal.aborted) {
        const canceled: A2aTaskRecord = {
          ...record,
          status: "canceled",
          updatedAtMs: this.#clock.nowMs(),
        };
        this.#tasks.set(taskId, canceled);
        return ok(canceled);
      }
      const completed: A2aTaskRecord = {
        ...record,
        status: "completed",
        artifacts: output.artifacts,
        updatedAtMs: this.#clock.nowMs(),
      };
      this.#tasks.set(taskId, completed);
      return ok(completed);
    } catch (error) {
      const failed: A2aTaskRecord = {
        ...record,
        status: controller.signal.aborted ? "canceled" : "failed",
        updatedAtMs: this.#clock.nowMs(),
      };
      this.#tasks.set(taskId, failed);
      return err(
        createAgentError(
          "FATAL_BUSINESS_ERROR",
          `A2A task "${taskId}" failed: ${error instanceof Error ? error.message : String(error)}`,
        ),
      );
    } finally {
      this.#activeControllers.delete(taskId);
    }
  }

  cascadeCancelParentRun(parentRunId: string): number {
    const childIds = this.#childTasksByParent.get(parentRunId);
    if (childIds === undefined) {
      return 0;
    }
    let canceledCount = 0;
    for (const taskId of childIds) {
      const ctrl = this.#activeControllers.get(taskId);
      if (ctrl !== undefined) {
        ctrl.abort();
      }
      const task = this.#tasks.get(taskId);
      if (task !== undefined && task.status !== "completed" && task.status !== "canceled") {
        this.#tasks.set(taskId, { ...task, status: "canceled", updatedAtMs: this.#clock.nowMs() });
        canceledCount += 1;
      }
    }
    return canceledCount;
  }

  getTask(taskId: string): A2aTaskRecord | undefined {
    return this.#tasks.get(taskId);
  }
}
