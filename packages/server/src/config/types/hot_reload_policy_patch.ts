export interface HotReloadPolicyPatch {
  readonly rateLimitMultiplier?: number | undefined;
  readonly circuitBreakerThreshold?: number | undefined;
  readonly defaultCacheTtlMs?: number | undefined;
  readonly logSampleRate?: number | undefined;
  readonly featureFlags?: Readonly<Record<string, boolean | null | undefined>> | undefined;
}
