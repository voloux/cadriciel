import { ConfigController } from "@voloux/ui/config";
import { ColorSpaceController } from "@voloux/ui/tokens";

import type { SchemeTokenSet } from "@voloux/ui/tokens";

/**
 * The opaque color directly behind an element. Every opaque web surface publishes its own fill, so
 * focus ring gaps and the cut-out borders around overlapping avatars match the surface they sit on
 * instead of always showing the page canvas.
 */
export class BackdropColorResolver {
  static readonly CSS_VAR = "--vx-backdrop";

  static resolve(schemeTokens: Pick<SchemeTokenSet, "canvas">): string {
    return `var(${BackdropColorResolver.CSS_VAR}, ${schemeTokens.canvas})`;
  }

  /** Color a surface shows to its content: its fill flattened onto whatever is behind it. */
  static flatten(fill: unknown, behind: string): string {
    if (fill === "transparent" || !ConfigController.isValidColorInput(fill)) {
      return behind;
    }
    return ColorSpaceController.compositeOver(fill, behind);
  }
}
