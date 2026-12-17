import type { PrimitiveStyle } from "../../../types/primitive_style.js";

export interface AudioPrimitiveProps {
  readonly src?: string | undefined;
  readonly playing?: boolean | undefined;
  readonly muted?: boolean | undefined;
  readonly volume?: number | undefined;
  readonly playbackRate?: number | undefined;
  readonly currentTime?: number | undefined;
  readonly loop?: boolean | undefined;
  readonly preload?: "none" | "metadata" | "auto" | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onTimeUpdate?: ((currentTime: number) => void) | undefined;
  readonly onEnded?: (() => void) | undefined;
  readonly onDurationChange?: ((duration: number) => void) | undefined;
}
