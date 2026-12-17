import { BaseStyleResolver } from "@voloux/ui/core";
import { ColorSpaceController } from "@voloux/ui/tokens";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { StickyHeaderStyleInput } from "../types/sticky_header_style_input.js";

export class StickyHeaderStyleResolver extends BaseStyleResolver<
  StickyHeaderStyleInput,
  PrimitiveStyle
> {
  static resolve(input: StickyHeaderStyleInput): PrimitiveStyle {
    const {
      config,
      schemeTokens,
      scrollProgress,
      isHidden,
      reducedMotion,
      resolvedPadding,
      style,
    } = input;

    const transitionValue = reducedMotion
      ? undefined
      : [
          "background-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          "box-shadow var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          "backdrop-filter var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          "border-bottom-color var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
          "transform var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
        ].join(", ");

    const borderOklch = ColorSpaceController.parseToOklch(schemeTokens.borderSubtle);

    const base: PrimitiveStyle = {
      position: "sticky",
      top: 0,
      zIndex: config.layout.zIndex.sticky,
      width: "100%",
      boxSizing: "border-box",
      paddingBlock: resolvedPadding,
      paddingInline: resolvedPadding,
      borderBottomWidth: config.surface.border.width,
      borderBottomStyle: "solid",
      borderBottomColor:
        scrollProgress > 0
          ? ColorSpaceController.formatWithAlpha(borderOklch, scrollProgress)
          : "transparent",
      // Flat at rest. Once pinned the surface recipe supplies the elevation for the pinned
      // tier, so the header follows `surface.elevation` like every other raised surface.
      ...(scrollProgress > 0 ? {} : { boxShadow: "none" }),
      transform: isHidden ? "translate3d(0, -100%, 0)" : "translate3d(0, 0, 0)",
      transition: transitionValue,
    };

    if (style !== undefined) {
      return { ...base, ...style };
    }
    return base;
  }

  resolve(input: StickyHeaderStyleInput): PrimitiveStyle {
    return StickyHeaderStyleResolver.resolve(input);
  }
}
