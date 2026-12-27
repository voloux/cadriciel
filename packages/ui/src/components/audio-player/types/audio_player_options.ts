import type { AudioPlayerVariant } from "./audio_player_variant.js";

export interface AudioPlayerOptions {
  readonly src?: string | undefined;
  readonly durationSec: number;
  readonly currentTimeSec?: number | undefined;
  readonly variant: AudioPlayerVariant;
  readonly playbackRate: number;
  readonly reducedMotion: boolean;
  readonly isRtl: boolean;
}
