export interface HapticsOptions {
  readonly intensity?: "none" | "subtle" | "standard" | "crisp" | undefined;
  readonly minIntervalMs?: number | undefined;
}
