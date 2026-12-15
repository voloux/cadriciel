import type { SemanticTone } from "./semantic-tone.js";
import type { TonalRamp } from "./tonal-ramp.js";

export interface SchemeTokenSet {
  readonly scheme: "light" | "dark";
  readonly canvas: string;
  readonly foreground: string;
  readonly foregroundMuted: string;
  readonly borderSubtle: string;
  readonly borderStrong: string;
  readonly focusRing: string;
  readonly scrim: string;
  readonly ramps: Record<SemanticTone, TonalRamp>;
}
