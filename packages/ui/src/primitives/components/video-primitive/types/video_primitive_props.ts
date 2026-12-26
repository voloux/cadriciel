import type { PrimitiveStyle } from "../../../types/primitive_style.js";

export interface VideoPrimitiveProps {
  readonly src?: string | undefined;
  readonly poster?: string | undefined;
  readonly captionsSrc?: string | undefined;
  readonly captionsLabel?: string | undefined;
  readonly captionsLang?: string | undefined;
  readonly playing?: boolean | undefined;
  readonly muted?: boolean | undefined;
  readonly volume?: number | undefined;
  readonly playbackRate?: number | undefined;
  readonly currentTime?: number | undefined;
  readonly captionsEnabled?: boolean | undefined;
  /**
   * Receives the text of the captions that are due, or `""` between two of them. The browser then
   * no longer draws them itself, so that they can be shown in the style of the app.
   */
  readonly onCaptionChange?: ((text: string) => void) | undefined;
  readonly loop?: boolean | undefined;
  readonly playsInline?: boolean | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
  readonly onTimeUpdate?: ((currentTime: number) => void) | undefined;
  readonly onEnded?: (() => void) | undefined;
  readonly onDurationChange?: ((duration: number) => void) | undefined;
}
