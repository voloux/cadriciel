export interface TactileAudioOptions {
  readonly enabled?: boolean | undefined;
  readonly profile?: "none" | "subtle" | "tactile" | undefined;
  readonly minIntervalMs?: number | undefined;
}
