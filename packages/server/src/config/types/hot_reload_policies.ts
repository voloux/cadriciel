export interface HotReloadPolicies {
  readonly rateLimitMultiplier: number;
  readonly circuitBreakerThreshold: number;
  readonly defaultCacheTtlMs: number;
  readonly logSampleRate: number;
  readonly featureFlags: Readonly<Record<string, boolean>>;
}
