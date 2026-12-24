import { BaseStyleResolver } from "@voloux/ui/core";

import type { PopoverArrowInput } from "../types/popover_arrow_input.js";
import type { PopoverArrowResult } from "../types/popover_arrow_result.js";

export class PopoverArrowStyleResolver extends BaseStyleResolver<
  PopoverArrowInput,
  PopoverArrowResult
> {
  static resolve(input: PopoverArrowInput): PopoverArrowResult {
    const { placement, arrowX, arrowY, floatingWidth, floatingHeight, panelRadius, borderWidth } =
      input;
    // Half of the arrow lies outside of the panel, however thick the border of the panel is.
    const outset = -4 - Math.max(0, borderWidth - 1);

    if (placement.startsWith("top")) {
      let left: number | undefined = undefined;
      if (arrowX !== null) {
        const minX = panelRadius + 6;
        const maxX = Math.max(minX, floatingWidth - panelRadius - 6);
        const clampedX = Math.max(minX, Math.min(maxX, arrowX));
        left = clampedX - 4;
      }
      return {
        left,
        bottom: outset,
        borderStyle: { borderBottomWidth: borderWidth, borderRightWidth: borderWidth },
      };
    }

    if (placement.startsWith("bottom")) {
      let left: number | undefined = undefined;
      if (arrowX !== null) {
        const minX = panelRadius + 6;
        const maxX = Math.max(minX, floatingWidth - panelRadius - 6);
        const clampedX = Math.max(minX, Math.min(maxX, arrowX));
        left = clampedX - 4;
      }
      return {
        left,
        top: outset,
        borderStyle: { borderTopWidth: borderWidth, borderLeftWidth: borderWidth },
      };
    }

    if (placement.startsWith("left")) {
      let top: number | undefined = undefined;
      if (arrowY !== null) {
        const minY = panelRadius + 6;
        const maxY = Math.max(minY, floatingHeight - panelRadius - 6);
        const clampedY = Math.max(minY, Math.min(maxY, arrowY));
        top = clampedY - 4;
      }
      return {
        right: outset,
        top,
        borderStyle: { borderTopWidth: borderWidth, borderRightWidth: borderWidth },
      };
    }

    let top: number | undefined = undefined;
    if (arrowY !== null) {
      const minY = panelRadius + 6;
      const maxY = Math.max(minY, floatingHeight - panelRadius - 6);
      const clampedY = Math.max(minY, Math.min(maxY, arrowY));
      top = clampedY - 4;
    }
    return {
      left: outset,
      top,
      borderStyle: { borderBottomWidth: borderWidth, borderLeftWidth: borderWidth },
    };
  }

  resolve(input: PopoverArrowInput): PopoverArrowResult {
    return PopoverArrowStyleResolver.resolve(input);
  }
}
