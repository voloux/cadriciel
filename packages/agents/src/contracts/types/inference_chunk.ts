import type { TokenUsage } from "./token_usage.js";

export interface InferenceChunk {
  readonly type: "text_delta" | "thinking_delta" | "tool_call" | "usage" | "finish" | "error";
  readonly textDelta?: string;
  readonly thinkingDelta?: string;
  readonly thinkingSignature?: string;
  readonly providerFamily?: string;
  readonly providerId?: string;
  readonly snapshotId?: string;
  readonly toolCall?: {
    readonly callId: string;
    readonly toolId: string;
    readonly arguments: Readonly<Record<string, unknown>>;
  };
  readonly usage?: TokenUsage;
  readonly finishReason?: "stop" | "tool_calls" | "length" | "content_filter" | "error";
  readonly errorCode?: string;
  readonly errorMessage?: string;
}
