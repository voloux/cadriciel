import { BaseStyleResolver } from "@voloux/ui/core";

import { SpacingValueResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { MasonryStyleInput } from "../types/masonry_style_input.js";
import type { MasonryStyles } from "../types/masonry_styles.js";

export class MasonryStyleResolver extends BaseStyleResolver<MasonryStyleInput, MasonryStyles> {
  static resolve(input: MasonryStyleInput): MasonryStyles {
    const resolvedGap = SpacingValueResolver.resolve(input.gap ?? "md", input.spacing);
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

  resolve(input: MasonryStyleInput): MasonryStyles {
    return MasonryStyleResolver.resolve(input);
  }
}
