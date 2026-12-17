import { createAgentError, err, ok } from "../../contracts/index.js";
import { ContentGuardrailPipeline } from "../../security-compliance/index.js";

import type {
  AgentPlatformError,
  CanonicalMessage,
  ModelGateway,
  Result,
} from "../../contracts/index.js";
import type { CheckpointStore, RunCheckpoint } from "../../execution/index.js";
import type { ReplayDiffReport } from "../types/replay_diff_report.js";

export class TrajectoryReplayDebugger {
  readonly #checkpointStore: CheckpointStore;
  readonly #guardrails: ContentGuardrailPipeline;

  constructor(
    checkpointStore: CheckpointStore,
    guardrails: ContentGuardrailPipeline = new ContentGuardrailPipeline(),
  ) {
    this.#checkpointStore = checkpointStore;
    this.#guardrails = guardrails;
  }

  async pullRedactedHistory(
    runId: string,
  ): Promise<Result<readonly RunCheckpoint[], AgentPlatformError>> {
    const history = await this.#checkpointStore.loadHistory(runId);
    if (history.length === 0) {
      return err(createAgentError("NOT_FOUND", `No checkpoints recorded for run "${runId}".`));
    }
    const redacted = history.map((cp) => ({
      ...cp,
      messages: cp.messages.map((msg) => this.#redactMessage(msg)),
      ...(cp.finalOutput !== undefined
        ? {
            finalOutput: this.#guardrails.scanText(cp.finalOutput, {
              redactPii: true,
              detectSecrets: true,
              detectPromptInjection: false,
            }).sanitizedText,
          }
        : {}),
    }));
    return ok(redacted);
  }

  async forkAndReplay(input: {
    readonly originalRunId: string;
    readonly forkAtStepIndex: number;
    readonly modelGateway: ModelGateway;
    readonly capabilityProfile: string;
    readonly modifiedSystemPrompt?: string;
    readonly maxCostUsd?: number;
  }): Promise<Result<ReplayDiffReport, AgentPlatformError>> {
    const historyRes = await this.pullRedactedHistory(input.originalRunId);
    if (!historyRes.ok) {
      return err(historyRes.error);
    }
    const history = historyRes.value;
    const latest = history.at(-1);
    const forkCp = history.find((cp) => cp.stepIndex >= input.forkAtStepIndex) ?? history[0];
    if (latest === undefined || forkCp === undefined) {
      return err(
        createAgentError("NOT_FOUND", `Checkpoint step ${input.forkAtStepIndex} not found.`),
      );
    }

    const baseMessages: CanonicalMessage[] = forkCp.messages.map((msg, idx) => {
      if (idx === 0 && msg.role === "system" && input.modifiedSystemPrompt !== undefined) {
        return { ...msg, content: [{ type: "text", text: input.modifiedSystemPrompt }] };
      }
      return msg;
    });

    const controller = new AbortController();
    let forkedOutput = "";
    let forkedCostUsd = forkCp.costAccumulatedUsd;

    for await (const chunk of input.modelGateway.invoke(
      {
        runId: `${input.originalRunId}_fork_s${input.forkAtStepIndex}`,
        tenantId: forkCp.tenantId,
        capabilityProfile: input.capabilityProfile,
        messages: baseMessages,
        maxCostRemainingUsd: input.maxCostUsd ?? 5,
      },
      controller.signal,
    )) {
      if (chunk.type === "text_delta" && chunk.textDelta !== undefined) {
        forkedOutput += chunk.textDelta;
      }
      if (chunk.type === "usage" && chunk.usage !== undefined) {
        forkedCostUsd = Number((forkedCostUsd + chunk.usage.costUsd).toFixed(8));
      }
    }

    const originalOutput = latest.finalOutput ?? "";
    return ok({
      originalRunId: input.originalRunId,
      forkedFromStep: forkCp.stepIndex,
      originalOutput,
      forkedOutput,
      outputChanged: originalOutput !== forkedOutput,
      costDeltaUsd: Number((forkedCostUsd - latest.costAccumulatedUsd).toFixed(8)),
      toolCallsReplayedFromMock: forkCp.toolResults.length,
      piiRedactedBeforeReplay: true,
    });
  }

  #redactMessage(msg: CanonicalMessage): CanonicalMessage {
    return {
      ...msg,
      content: msg.content.map((part) => {
        if (part.type === "text") {
          const scan = this.#guardrails.scanText(part.text, {
            redactPii: true,
            detectSecrets: true,
            detectPromptInjection: false,
          });
          return { type: "text", text: scan.sanitizedText };
        }
        return part;
      }),
    };
  }
}
