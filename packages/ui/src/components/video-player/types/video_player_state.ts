import type { MediaPlaybackState } from "@voloux/ui/core";

export interface VideoPlayerState extends MediaPlaybackState {
  readonly mediaDurationSec: number | null;
  readonly captionsOn: boolean;
  /** The caption of the file that is due right now, or `""`. */
  readonly captionCue: string;
  readonly syncedSrcProp?: string | undefined;
  readonly syncedTimeProp: number;
  readonly syncedMutedProp: boolean;
  readonly syncedCaptionsProp: boolean;
  readonly syncedRateProp: number;
  readonly scrubFocused: boolean;
  readonly volumeFocused: boolean;
  readonly isSpeedBoost: boolean;
  readonly seekFlash: "back" | "forward" | null;
  readonly isFullscreen: boolean;
  /** The width of the picture in pixels, or 0 before it is measured. */
  readonly width: number;
  readonly showRemaining: boolean;
  readonly hudHovered: boolean;
  readonly seekHovered: boolean;
  readonly playPressed: boolean;
  readonly effectiveVolume: number;
  readonly isMuted: boolean;
  readonly progressPercent: number;
  readonly reducedMotion: boolean;
  readonly isRtl: boolean;
}
