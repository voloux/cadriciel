import type { OklchColor } from "@voloux/ui/tokens";

import type { ColorHsv } from "./color_hsv.js";

/** Where the sliders and the plane stand. The hue stays while the color itself has none. */
export interface ColorChannels {
  readonly oklch: OklchColor;
  /** The chroma that was chosen. Some lightnesses and hues can only show less of it. */
  readonly chosenChroma: number;
  readonly hsv: ColorHsv;
  readonly planeHue: number;
}
