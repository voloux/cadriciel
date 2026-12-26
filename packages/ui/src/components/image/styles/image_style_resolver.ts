import { BaseStyleResolver } from "@voloux/ui/core";
import { TonalFillResolver } from "@voloux/ui/tokens";

import {
  BoxStyleResolver,
  FittedWidthStyleResolver,
  RatioFrameStyleResolver,
  SurfaceEffectsResolver,
} from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { ImageStyleInput } from "../types/image_style_input.js";
import type { ImageStyles } from "../types/image_styles.js";

export class ImageStyleResolver extends BaseStyleResolver<ImageStyleInput, ImageStyles> {
  static resolve(input: ImageStyleInput): ImageStyles {
    const {
      tokens,
      config,
      scheme,
      state,
      width,
      height,
      aspectRatio,
      placeholderColor,
      radius,
      style,
    } = input;
    const schemeTokens = tokens[scheme];
    const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
      config.interaction.focusRing,
      schemeTokens,
    );
    const resolvedRadius = radius ?? tokens.radii.md;
    const resolvedPlaceholder = placeholderColor ?? TonalFillResolver.resolve(schemeTokens);
    const shimmerHighlight = TonalFillResolver.resolve(schemeTokens, "medium");

    const hasContentBox =
      (style?.aspectRatio ?? aspectRatio) !== undefined &&
      // An app may lay out the frame in another way.
      style?.display === undefined &&
      style?.flexDirection === undefined;
    const baseFrameStyle: PrimitiveStyle = {
      position: "relative",
      ...(hasContentBox ? RatioFrameStyleResolver.FRAME : { display: "block" }),
      overflow: "hidden",
      ...FittedWidthStyleResolver.resolveGiven(width),
      height,
      aspectRatio: aspectRatio !== undefined ? String(aspectRatio) : undefined,
      borderRadius: resolvedRadius,
      backgroundColor: resolvedPlaceholder,
      ...(state.showShimmer
        ? {
            backgroundImage: `linear-gradient(90deg, ${resolvedPlaceholder} 25%, ${shimmerHighlight} 50%, ${resolvedPlaceholder} 75%)`,
            backgroundSize: "200% 100%",
            animation: "vx-shimmer 1.6s ease-in-out infinite",
          }
        : {}),
      boxSizing: "border-box",
    };

    const frameStyle: PrimitiveStyle =
      style !== undefined ? { ...baseFrameStyle, ...style } : baseFrameStyle;
    const box = BoxStyleResolver.split(frameStyle);
    const contentStyle = hasContentBox ? RatioFrameStyleResolver.CONTENT : undefined;

    return {
      frameStyle,
      pressableFrameStyle: {
        ...box.surface,
        // A button would hug its content otherwise.
        width: "100%",
        height: box.fill.height ?? frameStyle.height,
        position: "relative",
        borderWidth: 0,
        padding: 0,
        cursor: "pointer",
        outline: "none",
        ...(state.focused ? { boxShadow: focusRingShadow } : {}),
      },
      motionContainerStyle: { display: "block", ...box.outer },
      contentStyle,
      fallbackWrapperStyle: {
        ...(contentStyle ?? { width: "100%", height: "100%" }),
        minHeight: 48,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: tokens.spacing["3"] ?? 12,
        boxSizing: "border-box",
      },
      fallbackInnerStyle: {
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: tokens.spacing["1.5"] ?? 6,
      },
      fallbackTextStyle: {
        fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
        textAlign: "center",
      },
      fallbackIconColor: schemeTokens.foregroundMuted,
      mediaStyle: {
        display: "block",
        width: "100%",
        height: "100%",
        opacity: state.isLoaded ? 1 : 0,
        filter: !state.isLoaded && !state.reducedMotion ? "blur(8px)" : "blur(0px)",
        transform: !state.isLoaded && !state.reducedMotion ? "scale(1.03)" : "scale(1)",
        transition: state.reducedMotion
          ? undefined
          : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-enter), filter var(--vx-motion-duration-base) var(--vx-motion-ease-enter), transform var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease)",
      },
    };
  }

  resolve(input: ImageStyleInput): ImageStyles {
    return ImageStyleResolver.resolve(input);
  }
}
