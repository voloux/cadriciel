export interface VideoPlayerOptions {
  readonly src?: string | undefined;
  readonly durationSec?: number | undefined;
  readonly initialTimeSec: number;
  readonly captionsEnabled: boolean;
  readonly playbackRate: number;
  readonly muted: boolean;
  readonly reducedMotion: boolean;
  readonly isRtl: boolean;
}
