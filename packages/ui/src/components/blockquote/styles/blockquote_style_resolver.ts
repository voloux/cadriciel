import { BaseStyleResolver } from "@voloux/ui/core";

import { FontWeightStyleResolver, UiLabelStyleResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { BlockquoteStyleInput } from "../types/blockquote_style_input.js";
import type { BlockquoteStyles } from "../types/blockquote_styles.js";

export class BlockquoteStyleResolver extends BaseStyleResolver<
  BlockquoteStyleInput,
  BlockquoteStyles
> {
  static resolve(input: BlockquoteStyleInput): BlockquoteStyles {
    const { tokens, config, scheme, state, style } = input;
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const accentColor =
      state.tone === "neutral"
        ? schemeTokens.ramps.neutral.step7
        : schemeTokens.ramps[state.tone].step8;
    const padInlineStart = tokens.spacing["4"] ?? 16;
    const padBlock = tokens.spacing["1"] ?? 4;
    const accentBorderWidth = 3;

    const baseContainerStyle: PrimitiveStyle = {
      margin: 0,
      paddingInlineStart: padInlineStart,
      paddingInlineEnd: tokens.spacing["2"] ?? 8,
      paddingBlock: padBlock,
      borderWidth: 0,
      borderInlineStartWidth: accentBorderWidth,
      borderInlineStartStyle: "solid",
      borderInlineStartColor: accentColor,
      backgroundColor: "transparent",
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["2"] ?? 8,
    };

    const containerStyle: PrimitiveStyle =
      style === undefined ? baseContainerStyle : { ...baseContainerStyle, ...style };

    const bodyStyle: PrimitiveStyle = {
      margin: 0,
      fontFamily: config.typography.fontFamily[config.typography.roles.quote].join(", "),
      fontSize: tokens.typography.md.fontSize,
      lineHeight: `${String(tokens.typography.md.lineHeight)}px`,
      letterSpacing: `${String(tokens.typography.md.letterSpacing)}em`,
      fontStyle: "italic",
      color: schemeTokens.foreground,
    };

    const footerStyle: PrimitiveStyle = {
      display: "flex",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: tokens.spacing["1"] ?? 4,
      fontFamily: config.typography.fontFamily[config.typography.roles.body].join(", "),
      fontSize: tokens.typography.sm.fontSize,
      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
      color: schemeTokens.foregroundMuted,
    };

    const collapsibleGridStyle: PrimitiveStyle = {
      display: "grid",
      gridTemplateRows: state.expanded ? "1fr" : "0fr",
      transition: state.reducedMotion
        ? undefined
        : "grid-template-rows var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
    };

    const collapsibleInnerStyle: PrimitiveStyle = {
      overflow: "hidden",
      minHeight: state.collapsedLines * tokens.typography.md.lineHeight,
    };

    const toggleButtonStyle: PrimitiveStyle = {
      display: "flex",
      alignSelf: "flex-start",
      paddingBlock: tokens.spacing["0.5"] ?? 2,
      paddingInline: 0,
      borderWidth: 0,
      backgroundColor: "transparent",
      color: schemeTokens.ramps[state.tone].step11,
      cursor: "pointer",
    };

    const mediumWeight = FontWeightStyleResolver.resolve(config.typography.weights.medium);

    const toggleTextStyle: PrimitiveStyle = {
      fontFamily: config.typography.fontFamily[config.typography.roles.body].join(", "),
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      fontWeight: mediumWeight,
      color: schemeTokens.ramps[state.tone].step11,
      ...UiLabelStyleResolver.resolveButton(config),
    };

    const authorTextStyle: PrimitiveStyle = {
      fontWeight: mediumWeight,
      color: schemeTokens.foreground,
    };

    // The comma sits right after the author, so it takes back the gap that precedes it.
    const separatorTextStyle: PrimitiveStyle = {
      marginInlineStart: -(tokens.spacing["1"] ?? 4),
      color: schemeTokens.foregroundMuted,
    };

    const citeTextStyle: PrimitiveStyle = {
      fontStyle: "italic",
      color: schemeTokens.foregroundMuted,
    };

    return {
      containerStyle,
      bodyStyle,
      footerStyle,
      accentColor,
      collapsibleGridStyle,
      collapsibleInnerStyle,
      toggleButtonStyle,
      toggleTextStyle,
      authorTextStyle,
      separatorTextStyle,
      citeTextStyle,
    };
  }

  resolve(input: BlockquoteStyleInput): BlockquoteStyles {
    return BlockquoteStyleResolver.resolve(input);
  }
}
