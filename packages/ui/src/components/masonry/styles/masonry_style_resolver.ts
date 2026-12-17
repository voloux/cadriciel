import { BaseStyleResolver } from "@voloux/ui/core";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { MasonryStyleInput } from "../types/masonry_style_input.js";
import type { MasonryStyles } from "../types/masonry_styles.js";

export class MasonryStyleResolver extends BaseStyleResolver<MasonryStyleInput, MasonryStyles> {
  static resolve(input: MasonryStyleInput): MasonryStyles {
    const resolvedGap = MasonryStyleResolver.#resolveGap(input.gap, input.spacing);
    const gapTransition =
      input.layoutTransitions && !input.reducedMotion
        ? "gap var(--vx-motion-duration-base) var(--vx-motion-ease-standard)"
        : undefined;

    const baseRoot: PrimitiveStyle = {
      display: "flex",
      flexDirection: "row",
      alignItems: "flex-start",
      gap: resolvedGap,
      width: "100%",
      transition: gapTransition,
    };

    const rootStyle: PrimitiveStyle =
      input.style !== undefined ? { ...baseRoot, ...input.style } : baseRoot;

    const columnStyle: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      flex: 1,
      minWidth: 0,
      gap: resolvedGap,
      transition: gapTransition,
    };

    return { rootStyle, columnStyle };
  }

  static #resolveGap(
    gap: number | string | undefined,
    spacing: Record<string, number>,
  ): number | string {
    if (gap === undefined) {
      return spacing["4"] ?? 16;
    }
    if (typeof gap === "number") {
      return gap;
    }
    const tokenVal = spacing[gap];
    if (tokenVal !== undefined) {
      return tokenVal;
    }
    return gap;
  }

  resolve(input: MasonryStyleInput): MasonryStyles {
    return MasonryStyleResolver.resolve(input);
  }
}
