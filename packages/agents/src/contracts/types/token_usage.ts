export interface TokenUsage {
  readonly inputTokens: number;
  readonly cachedInputTokens: number;
  readonly reasoningTokens: number;
  readonly audioTokens: number;
  readonly outputTokens: number;
  readonly costUsd: number;
}
