import { createHash } from "node:crypto";

import type { EmbeddingBatch, InferenceChunk, InferenceRequest } from "../../contracts/index.js";
import type { ProviderEndpoint } from "../types/provider_endpoint.js";
import type { ModelProviderAdapter } from "./model_provider_adapter.js";

export class MockModelProviderAdapter implements ModelProviderAdapter {
  readonly providerId: string;
  readonly modelFamily: string;
  readonly #receivedRequests: InferenceRequest[] = [];
  #handler?: (
    endpoint: ProviderEndpoint,
    request: InferenceRequest,
    callIndex: number,
  ) => readonly InferenceChunk[] | Promise<readonly InferenceChunk[]>;
  #failHttpStatus: number | undefined;
  #failMidStream = false;
  readonly #delayMs: number;
  #callCount = 0;

  constructor(options: {
    readonly providerId: string;
    readonly modelFamily: string;
    readonly handler?: (
      endpoint: ProviderEndpoint,
      request: InferenceRequest,
      callIndex: number,
    ) => readonly InferenceChunk[] | Promise<readonly InferenceChunk[]>;
    readonly failHttpStatus?: number;
    readonly failMidStream?: boolean;
    readonly delayMs?: number;
  }) {
    this.providerId = options.providerId;
    this.modelFamily = options.modelFamily;
    if (options.handler !== undefined) {
      this.#handler = options.handler;
    }
    if (options.failHttpStatus !== undefined) {
      this.#failHttpStatus = options.failHttpStatus;
    }
    if (options.failMidStream !== undefined) {
      this.#failMidStream = options.failMidStream;
    }
    this.#delayMs = options.delayMs ?? 0;
  }

  setFault(options: { readonly httpStatus?: number; readonly midStream?: boolean }): void {
    if (options.httpStatus !== undefined) {
      this.#failHttpStatus = options.httpStatus;
    } else {
      this.#failHttpStatus = undefined;
    }
    this.#failMidStream = options.midStream ?? false;
  }

  setHandler(
    handler: (
      endpoint: ProviderEndpoint,
      request: InferenceRequest,
      callIndex: number,
    ) => readonly InferenceChunk[] | Promise<readonly InferenceChunk[]>,
  ): void {
    this.#handler = handler;
  }

  getReceivedRequests(): readonly InferenceRequest[] {
    return [...this.#receivedRequests];
  }

  async *invokeStream(
    endpoint: ProviderEndpoint,
    request: InferenceRequest,
    signal: AbortSignal,
  ): AsyncIterable<InferenceChunk> {
    this.#callCount += 1;
    this.#receivedRequests.push(request);
    if (signal.aborted) {
      throw new Error("Inference aborted before provider dispatch.");
    }
    if (this.#delayMs > 0) {
      await new Promise((resolve) => {
        setTimeout(resolve, this.#delayMs);
      });
    }
    if (this.#failHttpStatus !== undefined) {
      const status = this.#failHttpStatus;
      const errObj = new Error(`Provider "${this.providerId}" returned HTTP ${status}.`);
      Object.assign(errObj, { httpStatus: status });
      throw errObj;
    }

    if (this.#failMidStream) {
      yield {
        type: "text_delta",
        textDelta: "Partial response before failure...",
        providerId: this.providerId,
        providerFamily: this.modelFamily,
        snapshotId: endpoint.snapshotId,
      };
      const errObj = new Error(`Provider "${this.providerId}" dropped stream mid-turn (HTTP 503).`);
      Object.assign(errObj, { httpStatus: 503 });
      throw errObj;
    }

    if (this.#handler !== undefined) {
      const customChunks = await this.#handler(endpoint, request, this.#callCount);
      for (const chunk of customChunks) {
        yield {
          providerId: this.providerId,
          providerFamily: this.modelFamily,
          snapshotId: endpoint.snapshotId,
          ...chunk,
        };
      }
      return;
    }

    const lastUserText = MockModelProviderAdapter.#extractLastText(request);
    const inputTokens = Math.max(20, Math.ceil(JSON.stringify(request.messages).length / 4));
    const cachedInputTokens =
      request.promptCaching !== "disabled" &&
      request.messages.some((m) => m.cacheBreakpoint === true)
        ? Math.floor(inputTokens * 0.5)
        : 0;
    const reasoningTokens =
      request.reasoning !== undefined && request.reasoning.effort !== "none" ? 64 : 0;

    if (reasoningTokens > 0) {
      yield {
        type: "thinking_delta",
        thinkingDelta:
          request.reasoning?.returnThinkingSummary === true
            ? `Analyzed request via ${endpoint.snapshotId}.`
            : "",
        thinkingSignature: `sig_${this.modelFamily}_${createHash("sha256").update(request.runId).digest("hex").slice(0, 12)}`,
        providerId: this.providerId,
        providerFamily: this.modelFamily,
        snapshotId: endpoint.snapshotId,
      };
    }

    const responseText =
      request.outputJsonSchema !== undefined
        ? JSON.stringify({ status: "ok", summary: lastUserText, provider: this.providerId })
        : `[${this.providerId}/${endpoint.snapshotId}] Processed: ${lastUserText}`;

    yield {
      type: "text_delta",
      textDelta: responseText,
      providerId: this.providerId,
      providerFamily: this.modelFamily,
      snapshotId: endpoint.snapshotId,
    };

    const outputTokens = Math.max(10, Math.ceil(responseText.length / 4));
    yield {
      type: "usage",
      providerId: this.providerId,
      providerFamily: this.modelFamily,
      snapshotId: endpoint.snapshotId,
      usage: {
        inputTokens: inputTokens - cachedInputTokens,
        cachedInputTokens,
        reasoningTokens,
        audioTokens: 0,
        outputTokens,
        costUsd: 0,
      },
    };
    yield {
      type: "finish",
      finishReason: "stop",
      providerId: this.providerId,
      providerFamily: this.modelFamily,
      snapshotId: endpoint.snapshotId,
    };
  }

  async embed(
    endpoint: ProviderEndpoint,
    profile: string,
    inputs: readonly string[],
  ): Promise<EmbeddingBatch> {
    await Promise.resolve();
    const vectors = inputs.map((text) => MockModelProviderAdapter.#deterministicVector(text, 16));
    const totalTokens = inputs.reduce(
      (acc, text) => acc + Math.max(1, Math.ceil(text.length / 4)),
      0,
    );
    const costUsd = (totalTokens / 1_000_000) * endpoint.pricing.inputPerMillionUsd;
    return {
      profile,
      snapshotId: endpoint.snapshotId,
      providerId: this.providerId,
      vectors,
      totalTokens,
      costUsd,
    };
  }

  static #extractLastText(request: InferenceRequest): string {
    for (let idx = request.messages.length - 1; idx >= 0; idx -= 1) {
      const msg = request.messages[idx];
      if (msg === undefined) {
        continue;
      }
      for (const part of msg.content) {
        if (part.type === "text") {
          return part.text;
        }
      }
    }
    return "empty";
  }

  static #deterministicVector(text: string, dims: number): readonly number[] {
    const vec: number[] = Array.from({ length: dims }, () => 0);
    const tokens = text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length > 0);
    for (const token of tokens) {
      const digest = createHash("sha256").update(token).digest();
      for (let dim = 0; dim < dims; dim += 1) {
        const byte = digest[dim] ?? 0;
        vec[dim] = (vec[dim] ?? 0) + (byte / 127.5 - 1);
      }
    }
    const norm = Math.hypot(...vec);
    if (norm === 0) {
      return vec;
    }
    return vec.map((value) => Number((value / norm).toFixed(6)));
  }
}
