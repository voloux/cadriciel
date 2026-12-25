import { BaseStyleResolver } from "@voloux/ui/core";
import { TextScaleResolver } from "@voloux/ui/tokens";

import { FontWeightStyleResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { KbdProps } from "../types/kbd_props.js";
import type { KbdStyleInput } from "../types/kbd_style_input.js";
import type { KbdStyles } from "../types/kbd_styles.js";

export class KbdStyleResolver extends BaseStyleResolver<KbdStyleInput, KbdStyles> {
  static resolve(input: KbdStyleInput): KbdStyles {
    const { tokens, config, scheme, size, pressed, style } = input;
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const scale = tokens.typography[size];
    const { padX, padY, minWidth } = KbdStyleResolver.#resolveSizeMetrics(tokens, size);
    const baseBorderWidth = Math.max(1, config.surface.border.width);
    const hasElevation =
      config.surface.elevation.model !== "none" && config.surface.elevation.model !== "hover-lift";

    const bevelShadow =
      scheme === "dark"
        ? `0 1px 0 ${schemeTokens.borderStrong}, inset 0 1px 0 rgba(255, 255, 255, 0.08)`
        : `0 1px 0 ${schemeTokens.borderStrong}, 0 1px 2px rgba(0, 0, 0, 0.06)`;

    const containerStyle: PrimitiveStyle = {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      gap: tokens.spacing["1"] ?? 4,
      ...style,
    };

    const separatorStyle: PrimitiveStyle = {
      fontFamily: config.typography.fontFamily[config.typography.roles.body].join(", "),
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      color: schemeTokens.foregroundMuted,
    };

    const keycapStyle: PrimitiveStyle = {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      minWidth,
      paddingInline: padX,
      paddingBlock: padY,
      borderBottomWidth: baseBorderWidth,
      boxShadow: !hasElevation || pressed ? undefined : bevelShadow,
      transition:
        "box-shadow var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };

    const textStyle: PrimitiveStyle = {
      fontFamily: config.typography.fontFamily.mono.join(", "),
      fontSize: scale.fontSize,
      lineHeight: `${String(scale.lineHeight)}px`,
      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      color: schemeTokens.foreground,
      textTransform: config.typography.uiTransform === "uppercase" ? "uppercase" : undefined,
      whiteSpace: "nowrap",
    };

    return { containerStyle, separatorStyle, keycapStyle, textStyle };
  }

  static #resolveSizeMetrics(
    tokens: KbdStyleInput["tokens"],
    size: NonNullable<KbdProps["size"]>,
  ): { readonly padX: number; readonly padY: number; readonly minWidth: number } {
    if (size === "xs") {
      return { padX: 4, padY: 1, minWidth: TextScaleResolver.resolve(tokens, 18) };
    }
    if (size === "md") {
      return { padX: 8, padY: 3, minWidth: TextScaleResolver.resolve(tokens, 26) };
    }
    return { padX: 6, padY: 2, minWidth: TextScaleResolver.resolve(tokens, 22) };
  }

  resolve(input: KbdStyleInput): KbdStyles {
    return KbdStyleResolver.resolve(input);
  }
}
