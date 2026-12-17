export interface ProviderHealthSnapshot {
  readonly endpointId: string;
  readonly avgTtftMs: number;
  readonly avgInterTokenMs: number;
  readonly errorRate: number;
  readonly consecutiveFailures: number;
  readonly circuitState: "closed" | "open" | "half-open";
  readonly openUntilMs: number;
}
