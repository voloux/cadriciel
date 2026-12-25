import { BaseStyleResolver } from "@voloux/ui/core";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  LineNumberStyleResolver,
  SurfaceEffectsResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

import type { CodeSyntaxToken } from "../../../shared/index.js";
import type { CodeBlockStyleInput } from "../types/code_block_style_input.js";
import type { CodeBlockStyles } from "../types/code_block_styles.js";
import type { CodeLineItem } from "../types/code_line_item.js";
import type { CodeLineStyle } from "../types/code_line_style.js";

export class CodeBlockStyleResolver extends BaseStyleResolver<
  CodeBlockStyleInput,
  CodeBlockStyles
> {
  static resolveSyntaxTokenColor(
    kind: CodeSyntaxToken["kind"],
    schemeTokens: SchemeTokenSet,
  ): string | undefined {
    switch (kind) {
      case "keyword": {
        return schemeTokens.ramps.brand.step11;
      }
      case "string": {
        return schemeTokens.ramps.success.step11;
      }
      case "comment": {
        return schemeTokens.foregroundMuted;
      }
      case "number": {
        return schemeTokens.ramps.warning.step11;
      }
      case "type": {
        return schemeTokens.ramps.info.step11;
      }
      case "punctuation": {
        return schemeTokens.foregroundMuted;
      }
      default: {
        return undefined;
      }
    }
  }

  static resolveLineStyle(
    tokens: CompiledTokenSet,
    scheme: "light" | "dark",
    kind: CodeLineItem["kind"],
  ): CodeLineStyle {
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const padX = tokens.spacing["3"] ?? 12;

    if (kind === "added") {
      return {
        rowStyle: {
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-start",
          paddingInline: padX,
          backgroundColor: schemeTokens.ramps.success.step3,
          borderWidth: 0,
          borderInlineStartWidth: 2,
          borderInlineStartStyle: "solid",
          borderInlineStartColor: schemeTokens.ramps.success.step9,
        },
        marker: "+",
        markerColor: schemeTokens.ramps.success.step11,
      };
    }

    if (kind === "removed") {
      return {
        rowStyle: {
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-start",
          paddingInline: padX,
          backgroundColor: schemeTokens.ramps.danger.step3,
          borderWidth: 0,
          borderInlineStartWidth: 2,
          borderInlineStartStyle: "solid",
          borderInlineStartColor: schemeTokens.ramps.danger.step9,
        },
        marker: "-",
        markerColor: schemeTokens.ramps.danger.step11,
      };
    }

    if (kind === "highlight") {
      return {
        rowStyle: {
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-start",
          paddingInline: padX,
          backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
          borderWidth: 0,
          borderInlineStartWidth: 2,
          borderInlineStartStyle: "solid",
          borderInlineStartColor: schemeTokens.ramps.brand.step9,
        },
        marker: " ",
        markerColor: schemeTokens.ramps.brand.step11,
      };
    }

    return {
      rowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-start",
        paddingInline: padX,
        borderWidth: 0,
        borderInlineStartWidth: 2,
        borderInlineStartStyle: "solid",
        borderInlineStartColor: "transparent",
      },
      marker: " ",
      markerColor: schemeTokens.foregroundMuted,
    };
  }

  static resolve(input: CodeBlockStyleInput): CodeBlockStyles {
    const { tokens, config, scheme, state, copied, canCollapse, lineCount, style } = input;
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
      config.interaction.focusRing,
      schemeTokens,
    );
    const bodyFont = config.typography.fontFamily[config.typography.roles.body].join(", ");
    const monoFont = config.typography.fontFamily.mono.join(", ");
    const mediumWeight = FontWeightStyleResolver.resolve(config.typography.weights.medium);

    let wrapBorderColor = schemeTokens.borderSubtle;
    let wrapBgColor = "transparent";
    let wrapTextColor = schemeTokens.foregroundMuted;
    if (state.wrapped) {
      wrapBorderColor = schemeTokens.ramps.brand.step7;
      wrapBgColor = TonalFillResolver.resolve(schemeTokens, "subtle", "brand");
      wrapTextColor = schemeTokens.ramps.brand.step11;
    } else if (state.wrapHovered) {
      wrapBorderColor = schemeTokens.borderStrong;
      wrapBgColor = TonalFillResolver.resolve(schemeTokens);
      wrapTextColor = schemeTokens.foreground;
    }

    let copyBorderColor = schemeTokens.borderSubtle;
    let copyBgColor = "transparent";
    let copyTextColor = schemeTokens.foregroundMuted;
    if (copied) {
      copyBorderColor = schemeTokens.ramps.success.step7;
      copyBgColor = schemeTokens.ramps.success.step3;
      copyTextColor = schemeTokens.ramps.success.step11;
    } else if (state.copyHovered) {
      copyBorderColor = schemeTokens.borderStrong;
      copyBgColor = TonalFillResolver.resolve(schemeTokens);
      copyTextColor = schemeTokens.foreground;
    }

    const frameStyle: PrimitiveStyle = { overflow: "hidden", ...style };

    const headerStyle: PrimitiveStyle = {
      display: "flex",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "space-between",
      paddingInline: tokens.spacing["3"] ?? 12,
      paddingBlock: tokens.spacing["2"] ?? 8,
      borderWidth: 0,
      borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
      borderStyle: "solid",
      borderBottomColor: schemeTokens.borderSubtle,
      gap: tokens.spacing["2"] ?? 8,
    };

    const headerGroupStyle: PrimitiveStyle = {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      minWidth: 0,
      gap: tokens.spacing["2"] ?? 8,
    };

    const titleStyle: PrimitiveStyle = {
      flexShrink: 1,
      minWidth: 0,
      // Titles are often file paths, which have no spaces to break at.
      overflowWrap: "anywhere",
      fontFamily: bodyFont,
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      fontWeight: mediumWeight,
      color: schemeTokens.foreground,
    };

    const languageStyle: PrimitiveStyle = {
      fontFamily: monoFont,
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      color: schemeTokens.foregroundMuted,
      textTransform: "lowercase",
    };

    const wrapButtonStyle: PrimitiveStyle = {
      display: "inline-flex",
      alignItems: "center",
      paddingInline: tokens.spacing["2"] ?? 8,
      paddingBlock: tokens.spacing["1"] ?? 4,
      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
      ...BorderStyleResolver.resolve(tokens, schemeTokens, wrapBorderColor),
      backgroundColor: wrapBgColor,
      color: wrapTextColor,
      boxShadow: state.wrapFocused ? focusRingShadow : undefined,
      outline: "none",
      cursor: "pointer",
    };

    const wrapTextStyle: PrimitiveStyle = {
      fontFamily: bodyFont,
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      color: wrapTextColor,
      ...UiLabelStyleResolver.resolveButton(config),
    };

    const copyButtonStyle: PrimitiveStyle = {
      display: "inline-flex",
      alignItems: "center",
      gap: tokens.spacing["1"] ?? 4,
      paddingInline: tokens.spacing["2"] ?? 8,
      paddingBlock: tokens.spacing["1"] ?? 4,
      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
      ...BorderStyleResolver.resolve(tokens, schemeTokens, copyBorderColor),
      backgroundColor: copyBgColor,
      color: copyTextColor,
      boxShadow: state.copyFocused ? focusRingShadow : undefined,
      outline: "none",
      cursor: "pointer",
      transition: state.reducedMotion
        ? undefined
        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      animation:
        copied && !state.reducedMotion
          ? "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease) both"
          : undefined,
    };

    const copyTextStyle: PrimitiveStyle = {
      fontFamily: bodyFont,
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      color: copyTextColor,
      ...UiLabelStyleResolver.resolveButton(config),
    };

    const srStatusStyle: PrimitiveStyle = {
      position: "absolute",
      width: 1,
      height: 1,
      overflow: "hidden",
      opacity: 0,
      pointerEvents: "none",
    };

    const preStyle: PrimitiveStyle = {
      margin: 0,
      paddingBlock: tokens.spacing["3"] ?? 12,
      overflowX: state.wrapped ? "hidden" : "auto",
      fontFamily: monoFont,
      fontSize: tokens.typography.sm.fontSize,
      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
      color: schemeTokens.foreground,
    };

    const linesContainerStyle: PrimitiveStyle = {
      display: "block",
      fontFamily: monoFont,
      animation:
        canCollapse && state.expanded && !state.reducedMotion
          ? "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter) both"
          : undefined,
    };

    const gutterBaseStyle: PrimitiveStyle = {
      ...LineNumberStyleResolver.resolve(
        lineCount,
        tokens.typography.sm.fontSize,
        tokens.spacing["3"] ?? 12,
      ),
      display: "inline-block",
      cursor: "pointer",
      userSelect: "none",
    };

    const diffMarkerBaseStyle: PrimitiveStyle = {
      display: "inline-block",
      width: TextScaleResolver.resolve(tokens, 14),
      flexShrink: 0,
    };

    const lineTextStyle: PrimitiveStyle = {
      flex: 1,
      whiteSpace: state.wrapped ? "pre-wrap" : "pre",
      wordBreak: state.wrapped ? "break-word" : "normal",
    };

    const expandFooterStyle: PrimitiveStyle = {
      display: "flex",
      justifyContent: "center",
      paddingBlock: tokens.spacing["2"] ?? 8,
      borderWidth: 0,
      borderTopWidth: BorderStyleResolver.resolveWidth(tokens),
      borderStyle: "solid",
      borderTopColor: schemeTokens.borderSubtle,
    };

    const expandButtonStyle: PrimitiveStyle = {
      display: "inline-flex",
      alignItems: "center",
      gap: tokens.spacing["1"] ?? 4,
      paddingInline: tokens.spacing["3"] ?? 12,
      paddingBlock: tokens.spacing["1"] ?? 4,
      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
      borderWidth: 0,
      backgroundColor: state.expandHovered
        ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
        : "transparent",
      color: schemeTokens.ramps.brand.step11,
      boxShadow: state.expandFocused ? focusRingShadow : undefined,
      outline: "none",
      cursor: "pointer",
      transition: state.reducedMotion
        ? undefined
        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };

    const expandTextStyle: PrimitiveStyle = {
      fontFamily: bodyFont,
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      fontWeight: mediumWeight,
      color: schemeTokens.ramps.brand.step11,
      ...UiLabelStyleResolver.resolveButton(config),
    };

    const expandChevronStyle: PrimitiveStyle = {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      transform: state.expanded ? "rotate(180deg)" : "rotate(0deg)",
      transition: state.reducedMotion
        ? undefined
        : "transform var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };

    return {
      frameStyle,
      headerStyle,
      headerGroupStyle,
      titleStyle,
      languageStyle,
      wrapButtonStyle,
      wrapTextStyle,
      copyButtonStyle,
      copyTextStyle,
      copyTextColor,
      srStatusStyle,
      preStyle,
      linesContainerStyle,
      gutterBaseStyle,
      diffMarkerBaseStyle,
      lineTextStyle,
      expandFooterStyle,
      expandButtonStyle,
      expandTextStyle,
      expandChevronStyle,
    };
  }

  resolve(input: CodeBlockStyleInput): CodeBlockStyles {
    return CodeBlockStyleResolver.resolve(input);
  }
}
