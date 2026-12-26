import { ColorSpaceController } from "@voloux/ui/tokens";

import type { OklchColor } from "@voloux/ui/tokens";

/**
 * The colors along the chroma slider, from grey to the strongest color that can be shown at the
 * same lightness and hue. The slider goes on behind it, where the color stays the same.
 */
export function resolveChromaTrack(color: OklchColor, maxChroma: number): string {
  const grey = ColorSpaceController.oklchToSrgbHex({ ...color, c: 0, alpha: 1 });
  const strongest = ColorSpaceController.oklchToSrgbHex({ ...color, c: maxChroma, alpha: 1 });
  const reach = Math.round((ColorSpaceController.parseToOklch(strongest).c / maxChroma) * 100);
  return `linear-gradient(to right, ${grey} 0%, ${strongest} ${String(reach)}%)`;
}
