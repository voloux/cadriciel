import { BaseStyleResolver } from "@voloux/ui/core";

import { FontWeightStyleResolver, UiLabelStyleResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SemanticTone } from "@voloux/ui/tokens";

import type { TextProps } from "../types/text_props.js";
import type { TextStyleInput } from "../types/text_style_input.js";
import type { TextStyles } from "../types/text_styles.js";

export class TextStyleResolver extends BaseStyleResolver<TextStyleInput, TextStyles> {
  static resolve(input: TextStyleInput): TextStyles {
    const {
      tokens,
      config,
      scheme,
      state,
      size,
      weight,
      tone,
      muted,
      align,
      tabularNumerals,
      style,
    } = input;

    const resolvedSize = size ?? TextStyleResolver.#resolveDefaultSize(state.variant);
    const resolvedWeight = weight ?? TextStyleResolver.#resolveDefaultWeight(state.variant);
    const scale = tokens.typography[resolvedSize];
    const color = TextStyleResolver.#resolveTextColor(tokens, scheme, tone, muted === true);
    const useTabular = tabularNumerals ?? config.typography.tabularNumerals;
    // The provider root applies tabular numerals when the config enables them, so an explicit
    // `tabularNumerals={false}` has to reset the inherited value rather than just omit it.
    const explicitProportional = tabularNumerals === false ? "normal" : undefined;
    // Labels and overlines are UI chrome and follow the `ui` font role like form-field labels;
    // body and caption copy follow the `body` role.
    const fontRole =
      state.variant === "label" || state.variant === "overline"
        ? config.typography.roles.ui
        : config.typography.roles.body;
    const isUppercase =
      state.variant === "overline" && config.typography.overlineTransform === "uppercase";
    const letterSpacing = isUppercase ? scale.letterSpacing + 0.08 : scale.letterSpacing;
    const fontFamily = config.typography.fontFamily[fontRole].join(", ");

    const baseStyle: PrimitiveStyle = {
      margin: 0,
      fontFamily,
      fontSize: scale.fontSize,
      lineHeight: `${String(scale.lineHeight)}px`,
      letterSpacing: `${String(letterSpacing)}em`,
      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights[resolvedWeight]),
      fontVariantNumeric: useTabular ? "tabular-nums" : explicitProportional,
      color,
      textAlign: align,
      textTransform: isUppercase ? "uppercase" : undefined,
    };

    const textStyle: PrimitiveStyle = style === undefined ? baseStyle : { ...baseStyle, ...style };

    const withPretty: PrimitiveStyle =
      state.tag === "p" ? { ...textStyle, textWrap: "pretty" } : textStyle;

    const expandableTextStyle: PrimitiveStyle =
      !state.canExpand || state.reducedMotion
        ? withPretty
        : {
            ...withPretty,
            transition: "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
            animation: state.expanded
              ? "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter) both"
              : undefined,
          };

    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const toggleColor = schemeTokens.ramps.brand.step11;
    const toggleFontFamily = config.typography.fontFamily[config.typography.roles.body].join(", ");
    const toggleFontSize = tokens.typography.sm.fontSize;
    const toggleLineHeight = `${String(tokens.typography.sm.lineHeight)}px`;

    const toggleStyle: PrimitiveStyle = {
      marginTop: tokens.spacing["1"] ?? 4,
      padding: 0,
      backgroundColor: "transparent",
      borderWidth: 0,
      color: toggleColor,
      fontFamily: toggleFontFamily,
      fontSize: toggleFontSize,
      lineHeight: toggleLineHeight,
      cursor: "pointer",
      display: "inline-flex",
      alignItems: "center",
      transition: state.reducedMotion
        ? undefined
        : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };

    const toggleLabelStyle: PrimitiveStyle = {
      color: toggleColor,
      fontFamily: toggleFontFamily,
      fontSize: toggleFontSize,
      lineHeight: toggleLineHeight,
      ...UiLabelStyleResolver.resolveButton(config),
    };

    const containerStyle: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      alignItems: "flex-start",
    };

    return { textStyle, expandableTextStyle, toggleStyle, toggleLabelStyle, containerStyle };
  }

  static #resolveDefaultSize(
    variant: NonNullable<TextProps["variant"]>,
  ): NonNullable<TextProps["size"]> {
    if (variant === "label") {
      return "sm";
    }
    if (variant === "caption" || variant === "overline") {
      return "xs";
    }
    return "md";
  }

  static #resolveDefaultWeight(
    variant: NonNullable<TextProps["variant"]>,
  ): NonNullable<TextProps["weight"]> {
    if (variant === "label" || variant === "overline") {
      return "medium";
    }
    return "regular";
  }

  static #resolveTextColor(
    tokens: CompiledTokenSet,
    scheme: "light" | "dark",
    tone: SemanticTone | undefined,
    muted: boolean,
  ): string {
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    if (tone !== undefined) {
      return schemeTokens.ramps[tone].step11;
    }
    if (muted) {
      return schemeTokens.foregroundMuted;
    }
    return schemeTokens.foreground;
  }

  resolve(input: TextStyleInput): TextStyles {
    return TextStyleResolver.resolve(input);
  }
}
