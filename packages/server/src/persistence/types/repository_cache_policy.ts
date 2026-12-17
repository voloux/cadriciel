export interface RepositoryCachePolicy {
  readonly mode: "cache-aside" | "read-through" | "write-through" | "none";
  readonly ttlMs: number;
  readonly staleWhileRevalidateMs?: number;
  readonly ttlJitterPercent?: number;
  readonly tags?: readonly string[];
  readonly l1MaxItems?: number;
  readonly l1MaxBytes?: number;
}
