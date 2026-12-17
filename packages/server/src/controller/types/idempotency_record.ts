import type { TransportResponse } from "../../ports/index.js";

export interface IdempotencyRecord {
  readonly key: string;
  readonly payloadHash: string;
  readonly status: "in_flight" | "completed";
  readonly response?: TransportResponse;
  readonly createdAtMs: number;
}
