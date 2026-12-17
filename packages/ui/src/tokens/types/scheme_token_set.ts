import type { SemanticTone } from "./semantic_tone.js";
import type { TonalRamp } from "./tonal_ramp.js";

export interface SchemeTokenSet {
  readonly scheme: "light" | "dark";
  readonly canvas: string;
  readonly surface: string;
  readonly surfaceRecessed: string;
  readonly hasCustomSurface: boolean;
  readonly hasCustomSurfaceRecessed: boolean;
  readonly hasCustomBorder: boolean;
  readonly foreground: string;
  readonly foregroundMuted: string;
  readonly borderSubtle: string;
  readonly borderStrong: string;
  readonly focusRing: string;
  readonly scrim: string;
  readonly ramps: Record<SemanticTone, TonalRamp>;
}
