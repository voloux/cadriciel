import { BaseStyleResolver } from "@voloux/ui/core";

import { RatioFrameStyleResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { AspectRatioProps } from "../types/aspect_ratio_props.js";
import type { AspectRatioStyleInput } from "../types/aspect_ratio_style_input.js";

export class AspectRatioStyleResolver extends BaseStyleResolver<
  AspectRatioStyleInput,
  PrimitiveStyle
> {
  /** Styles that lay out content only work on its direct parent. */
  static readonly #CONTENT_LAYOUT =
    /^(?:align(?:Content|Items)|columnGap|display|flex(?:Direction|Wrap)|gap|grid(?:Auto|Template)|justify(?:Content|Items)|place(?:Content|Items)|rowGap)/u;
  /** Lists, figures, and fieldsets need their parts as direct children. */
  static readonly #PARENTS_OF_PARTS: ReadonlySet<string> = new Set([
    "dl",
    "fieldset",
    "figure",
    "ol",
    "ul",
  ]);

  /** Whether the content stands in a box of its own, which is exactly as tall as the frame. */
  static hasContentBox({
    as = "div",
    overflow,
    style = {},
  }: Pick<AspectRatioProps, "as" | "overflow" | "style">): boolean {
    const isLaidOutByApp = Object.entries(style).some(
      ([key, value]) => value !== undefined && AspectRatioStyleResolver.#CONTENT_LAYOUT.test(key),
    );
    return (
      !isLaidOutByApp &&
      // The frame grows with content that may leave it.
      (style.overflow ?? overflow) !== "visible" &&
      !AspectRatioStyleResolver.#PARENTS_OF_PARTS.has(as)
    );
  }

  static resolve(input: AspectRatioStyleInput): PrimitiveStyle {
    const transitionValue = input.reducedMotion
      ? undefined
      : "border-radius var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";
    const base: PrimitiveStyle = {
      position: "relative",
      width: "100%",
      ...(input.hasContentBox === true ? RatioFrameStyleResolver.FRAME : {}),
      aspectRatio: input.safeRatio,
      overflow: input.overflow ?? "hidden",
      borderRadius: input.resolvedRadius,
      transition: transitionValue,
    };
    if (input.style !== undefined) {
      return { ...base, ...input.style };
    }
    return base;
  }

  resolve(input: AspectRatioStyleInput): PrimitiveStyle {
    return AspectRatioStyleResolver.resolve(input);
  }
}
