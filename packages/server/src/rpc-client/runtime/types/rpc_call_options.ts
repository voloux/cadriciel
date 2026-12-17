export interface RpcCallOptions {
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  readonly idempotencyKey?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly maxRetries?: number;
  readonly encoding?: "json" | "cbor";
  readonly onSseEvent?: (meta: {
    readonly id?: string;
    readonly event?: string;
    readonly retryMs?: number;
  }) => void;
}
