export interface HapticsOptions {
  readonly enabled?: boolean | undefined;
  readonly intensity?: "subtle" | "standard" | "crisp" | undefined;
  readonly minIntervalMs?: number | undefined;
}
