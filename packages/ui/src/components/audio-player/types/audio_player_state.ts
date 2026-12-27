import type { MediaPlaybackState } from "@voloux/ui/core";

import type { AudioHoverPreview } from "./audio_hover_preview.js";
import type { AudioPlayerVariant } from "./audio_player_variant.js";

export interface AudioPlayerState extends MediaPlaybackState {
  readonly variant: AudioPlayerVariant;
  readonly syncedSrcProp?: string | undefined;
  readonly syncedTimeProp?: number | undefined;
  readonly syncedRateProp: number;
  readonly playHovered: boolean;
  readonly playPressed: boolean;
  readonly muteHovered: boolean;
  readonly mutePressed: boolean;
  readonly rateHovered: boolean;
  readonly ratePressed: boolean;
  readonly volumeFocused: boolean;
  readonly waveformFocused: boolean;
  readonly showRemaining: boolean;
  readonly measuredWaveWidth: number | null;
  readonly hoverPreview: AudioHoverPreview | null;
  readonly effectiveVolume: number;
  readonly isMuted: boolean;
  readonly progressRatio: number;
  readonly waveWidth: number;
  readonly waveHeight: number;
  readonly reducedMotion: boolean;
  readonly isRtl: boolean;
}
