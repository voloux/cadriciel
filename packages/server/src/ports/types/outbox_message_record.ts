export interface OutboxMessageRecord {
  readonly id: string;
  readonly topic: string;
  readonly kind: "event" | "job";
  readonly payload: unknown;
  readonly headers: Readonly<Record<string, string>>;
  readonly partitionKey?: string;
  readonly priority?: number;
  readonly deliverAfterMs?: number;
  readonly attempts: number;
  readonly maxAttempts: number;
  readonly status: "pending" | "dispatched" | "dead_letter";
  readonly createdAtMs: number;
  readonly lastError?: string;
}
