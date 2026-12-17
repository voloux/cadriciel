import type { MediaPlaybackState } from "@voloux/ui/core";

export interface VideoPlayerState extends MediaPlaybackState {
  readonly mediaDurationSec: number | null;
  readonly captionsOn: boolean;
  readonly syncedMutedProp: boolean;
  readonly syncedCaptionsProp: boolean;
  readonly syncedRateProp: number;
  readonly scrubFocused: boolean;
  readonly volumeFocused: boolean;
  readonly isSpeedBoost: boolean;
  readonly seekFlash: "back" | "forward" | null;
  readonly isFullscreen: boolean;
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
