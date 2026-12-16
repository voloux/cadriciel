import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

export interface VideoPlayerProps {
  readonly src: string;
  readonly poster?: string | undefined;
  readonly title?: string | undefined;
  readonly durationSec?: number | undefined;
  readonly initialTimeSec?: number | undefined;
  readonly captionsEnabled?: boolean | undefined;
  readonly captionText?: string | undefined;
  /** WebVTT track rendered by the media element while captions are on. */
  readonly captionsSrc?: string | undefined;
  readonly captionsLabel?: string | undefined;
  readonly captionsLang?: string | undefined;
  readonly playbackRate?: number | undefined;
  readonly muted?: boolean | undefined;
  readonly onPlayChange?: ((playing: boolean) => void) | undefined;
  readonly onTimeChange?: ((currentTimeSec: number) => void) | undefined;
  readonly onMuteChange?: ((muted: boolean) => void) | undefined;
  readonly onCaptionsChange?: ((enabled: boolean) => void) | undefined;
  readonly onPlaybackRateChange?: ((rate: number) => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
