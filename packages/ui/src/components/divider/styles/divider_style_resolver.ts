import { BaseStyleResolver } from "@voloux/ui/core";
import { ColorSpaceController } from "@voloux/ui/tokens";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { DividerStyleInput } from "../types/divider_style_input.js";
import type { DividerStyles } from "../types/divider_styles.js";

export class DividerStyleResolver extends BaseStyleResolver<DividerStyleInput, DividerStyles> {
  static resolve(input: DividerStyleInput): DividerStyles {
    const { orientation, variant, animated, reducedMotion, tokens, config, scheme, style } = input;
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;

    const baseLine = DividerStyleResolver.#buildLineStyle(
      orientation,
      variant,
      tokens,
      config,
      scheme,
    );
    const lineStyle: PrimitiveStyle =
      animated && orientation === "horizontal" && !reducedMotion
        ? {
            ...baseLine,
            transformOrigin: "center",
            animation:
              "vx-draw-x var(--vx-motion-spring-standard-duration) var(--vx-motion-spring-standard-ease) both",
          }
        : baseLine;

    const baseWrapper: PrimitiveStyle = {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      gap: tokens.spacing["3"] ?? 12,
      width: "100%",
    };
    const labelWrapperStyle: PrimitiveStyle =
      style !== undefined ? { ...baseWrapper, ...style } : baseWrapper;

    const segmentStyle: PrimitiveStyle = { ...lineStyle, width: undefined, flex: 1 };

    const labelTextStyle: PrimitiveStyle = {
      fontFamily: config.typography.fontFamily[config.typography.roles.body].join(", "),
      color: schemeTokens.foregroundMuted,
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      letterSpacing: `${String(tokens.typography.xs.letterSpacing)}em`,
      whiteSpace: "nowrap",
      transition: reducedMotion
        ? undefined
        : "opacity var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
      animation:
        animated && !reducedMotion
          ? "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter) both"
          : undefined,
    };

    const standaloneStyle: PrimitiveStyle =
      style !== undefined ? { ...lineStyle, ...style } : lineStyle;

    return { lineStyle, labelWrapperStyle, segmentStyle, labelTextStyle, standaloneStyle };
  }

  static #resolveStrokeColor(
    tokens: CompiledTokenSet,
    config: ResolvedVolouxConfig,
    scheme: "light" | "dark",
  ): string {
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const isGlassLike =
      config.color.darkModel === "glass-luminance" ||
      config.surface.material === "liquid-glass" ||
      config.surface.material === "frosted";

    if (isGlassLike) {
      const fgOklch = ColorSpaceController.parseToOklch(schemeTokens.foreground);
      const alpha = scheme === "dark" ? 0.16 : 0.12;
      return ColorSpaceController.formatWithAlpha(fgOklch, alpha);
    }
    return schemeTokens.borderSubtle;
  }

  static #buildLineStyle(
    orientation: "horizontal" | "vertical",
    variant: "hairline" | "inset" | "dashed",
    tokens: CompiledTokenSet,
    config: ResolvedVolouxConfig,
    scheme: "light" | "dark",
  ): PrimitiveStyle {
    const strokeColor = DividerStyleResolver.#resolveStrokeColor(tokens, config, scheme);
    const borderStyle = variant === "dashed" ? "dashed" : "solid";
    const insetSpace = tokens.spacing["4"] ?? 16;
    const lineWidth = Math.max(1, config.surface.border.width);

    if (orientation === "vertical") {
      return {
        width: 0,
        minHeight: tokens.spacing["4"] ?? 16,
        alignSelf: "stretch",
        borderWidth: 0,
        borderInlineStartWidth: lineWidth,
        borderStyle,
        borderInlineStartColor: strokeColor,
        marginBlock: variant === "inset" ? insetSpace : undefined,
      };
    }

    return {
      height: 0,
      width: variant === "inset" ? "auto" : "100%",
      alignSelf: variant === "inset" ? "stretch" : undefined,
      borderWidth: 0,
      borderTopWidth: lineWidth,
      borderStyle,
      borderTopColor: strokeColor,
      marginInline: variant === "inset" ? insetSpace : undefined,
    };
  }

  resolve(input: DividerStyleInput): DividerStyles {
    return DividerStyleResolver.resolve(input);
  }
}
