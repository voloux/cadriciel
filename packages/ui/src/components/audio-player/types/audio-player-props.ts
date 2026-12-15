import type { Ref } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AudioPlayerVariant } from "./audio-player-variant.js";

export interface AudioPlayerProps {
  readonly src: string;
  readonly title: string;
  readonly artist?: string | undefined;
  readonly durationSec: number;
  readonly currentTimeSec?: number | undefined;
  readonly waveform?: readonly number[] | undefined;
  readonly variant?: AudioPlayerVariant | undefined;
  readonly playbackRate?: number | undefined;
  readonly onPlayChange?: ((playing: boolean) => void) | undefined;
  readonly onSeek?: ((seconds: number) => void) | undefined;
  readonly onPlaybackRateChange?: ((rate: number) => void) | undefined;
  readonly ariaLabel?: string | undefined;
  readonly id?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly ref?: Ref<unknown> | undefined;
}
