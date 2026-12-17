import type {
  CanonicalMessage,
  EmbeddingBatch,
  InferenceChunk,
  InferenceRequest,
} from "../../contracts/index.js";
import type { ProviderEndpoint } from "../types/provider_endpoint.js";
import type { ModelProviderAdapter } from "./model_provider_adapter.js";

export class OpenAiCompatibleProviderAdapter implements ModelProviderAdapter {
  readonly providerId: string;
  readonly modelFamily: string;
  readonly #baseUrl: string;
  readonly #getAuthHeader: () => Promise<string>;
  readonly #fetchImpl: typeof fetch;

  constructor(options: {
    readonly providerId: string;
    readonly modelFamily: string;
    readonly baseUrl: string;
    readonly getAuthHeader: () => Promise<string>;
    readonly fetchImpl?: typeof fetch;
  }) {
    this.providerId = options.providerId;
    this.modelFamily = options.modelFamily;
    this.#baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.#getAuthHeader = options.getAuthHeader;
    this.#fetchImpl = options.fetchImpl ?? globalThis.fetch;
  }

  async *invokeStream(
    endpoint: ProviderEndpoint,
    request: InferenceRequest,
    signal: AbortSignal,
  ): AsyncIterable<InferenceChunk> {
    const authHeader = await this.#getAuthHeader();
    const payload: Record<string, unknown> = {
      model: endpoint.snapshotId,
      stream: false,
      messages: request.messages.map((message) =>
        OpenAiCompatibleProviderAdapter.#toOpenAiMessage(message),
      ),
    };

    if (request.tools !== undefined && request.tools.length > 0) {
      payload["tools"] = request.tools.map((tool) => ({
        type: "function",
        function: { name: tool.id, description: tool.description, parameters: tool.inputSchema },
      }));
    }
    if (request.outputJsonSchema !== undefined) {
      payload["response_format"] = {
        type: "json_schema",
        json_schema: { name: "structured_output", strict: true, schema: request.outputJsonSchema },
      };
    }
    if (request.reasoning !== undefined && endpoint.supportsReasoning) {
      payload["reasoning_effort"] = request.reasoning.effort;
      if (request.reasoning.maxThinkingTokens !== undefined) {
        payload["max_completion_tokens"] = request.reasoning.maxThinkingTokens;
      }
    }

    const response = await this.#fetchImpl(`${this.#baseUrl}/v1/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: authHeader },
      body: JSON.stringify(payload),
      signal,
    });

    if (!response.ok) {
      const errObj = new Error(
        `OpenAI-compatible endpoint "${endpoint.endpointId}" failed with HTTP ${response.status}.`,
      );
      Object.assign(errObj, { httpStatus: response.status });
      throw errObj;
    }

    const json: unknown = await response.json();
    const root = OpenAiCompatibleProviderAdapter.#asRecord(json);
    const choices = Array.isArray(root["choices"]) ? root["choices"] : [];
    const firstChoice = OpenAiCompatibleProviderAdapter.#asRecord(choices[0]);
    const message = OpenAiCompatibleProviderAdapter.#asRecord(firstChoice["message"]);
    const content = message["content"];

    if (typeof content === "string" && content.length > 0) {
      yield {
        type: "text_delta",
        textDelta: content,
        providerId: this.providerId,
        providerFamily: this.modelFamily,
        snapshotId: endpoint.snapshotId,
      };
    }

    const toolCalls = Array.isArray(message["tool_calls"]) ? message["tool_calls"] : [];
    for (const rawToolCall of toolCalls) {
      const tc = OpenAiCompatibleProviderAdapter.#asRecord(rawToolCall);
      const fn = OpenAiCompatibleProviderAdapter.#asRecord(tc["function"]);
      const callId = typeof tc["id"] === "string" ? tc["id"] : "call_0";
      const toolId = typeof fn["name"] === "string" ? fn["name"] : "unknown";
      let parsedArgs: Readonly<Record<string, unknown>> = {};
      if (typeof fn["arguments"] === "string") {
        const argVal: unknown = JSON.parse(fn["arguments"]);
        parsedArgs = OpenAiCompatibleProviderAdapter.#asRecord(argVal);
      }
      yield {
        type: "tool_call",
        toolCall: { callId, toolId, arguments: parsedArgs },
        providerId: this.providerId,
        providerFamily: this.modelFamily,
        snapshotId: endpoint.snapshotId,
      };
    }

    const usage = OpenAiCompatibleProviderAdapter.#asRecord(root["usage"]);
    yield {
      type: "usage",
      providerId: this.providerId,
      providerFamily: this.modelFamily,
      snapshotId: endpoint.snapshotId,
      usage: {
        inputTokens: typeof usage["prompt_tokens"] === "number" ? usage["prompt_tokens"] : 0,
        cachedInputTokens: 0,
        reasoningTokens: 0,
        audioTokens: 0,
        outputTokens:
          typeof usage["completion_tokens"] === "number" ? usage["completion_tokens"] : 0,
        costUsd: 0,
      },
    };
    yield {
      type: "finish",
      finishReason: toolCalls.length > 0 ? "tool_calls" : "stop",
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
    const authHeader = await this.#getAuthHeader();
    const response = await this.#fetchImpl(`${this.#baseUrl}/v1/embeddings`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: authHeader },
      body: JSON.stringify({ model: endpoint.snapshotId, input: inputs }),
    });
    if (!response.ok) {
      const errObj = new Error(
        `Embedding endpoint "${endpoint.endpointId}" failed with HTTP ${response.status}.`,
      );
      Object.assign(errObj, { httpStatus: response.status });
      throw errObj;
    }
    const json: unknown = await response.json();
    const root = OpenAiCompatibleProviderAdapter.#asRecord(json);
    const data = Array.isArray(root["data"]) ? root["data"] : [];
    const vectors: Array<readonly number[]> = [];
    for (const item of data) {
      const rec = OpenAiCompatibleProviderAdapter.#asRecord(item);
      const emb = rec["embedding"];
      if (Array.isArray(emb)) {
        vectors.push(emb.filter((entry): entry is number => typeof entry === "number"));
      }
    }
    const usage = OpenAiCompatibleProviderAdapter.#asRecord(root["usage"]);
    const totalTokens = typeof usage["total_tokens"] === "number" ? usage["total_tokens"] : 0;
    return {
      profile,
      snapshotId: endpoint.snapshotId,
      providerId: this.providerId,
      vectors,
      totalTokens,
      costUsd: (totalTokens / 1_000_000) * endpoint.pricing.inputPerMillionUsd,
    };
  }

  static #toOpenAiMessage(message: CanonicalMessage): Readonly<Record<string, unknown>> {
    const textParts = message.content
      .filter(
        (part): part is { readonly type: "text"; readonly text: string } => part.type === "text",
      )
      .map((part) => part.text)
      .join("\n");
    return {
      role: message.role,
      content: textParts,
      ...(message.toolCallId !== undefined ? { tool_call_id: message.toolCallId } : {}),
    };
  }

  static #asRecord(value: unknown): Readonly<Record<string, unknown>> {
    if (typeof value === "object" && value !== null && !Array.isArray(value)) {
      return { ...value };
    }
    return {};
  }
}
