import {
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  InputSurfaceStyleResolver,
} from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle, RichTextInputTheme } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

/** Resolves every visual token the rich text editor chrome and its text surface use. */
export class RichTextEditorStyleResolver {
  static readonly #TRANSITION =
    "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)";

  static fontSize(config: ResolvedVolouxConfig): number {
    return Math.round(14 * (config.typography.baseSize / 16) * 100) / 100;
  }

  static theme(
    config: ResolvedVolouxConfig,
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
  ): RichTextInputTheme {
    const fontSize = RichTextEditorStyleResolver.fontSize(config);
    const { fontFamily, roles, weights } = config.typography;
    return {
      fontFamily: fontFamily[roles.body].join(", "),
      headingFontFamily: fontFamily[roles.heading].join(", "),
      monoFontFamily: fontFamily.mono.join(", "),
      fontSize,
      lineHeight: Math.round(fontSize * 1.6),
      headingSizes: [
        Math.round(fontSize * 1.75),
        Math.round(fontSize * 1.4),
        Math.round(fontSize * 1.15),
      ],
      headingWeight: weights.semibold,
      boldWeight: weights.bold,
      textColor: schemeTokens.foreground,
      mutedColor: schemeTokens.foregroundMuted,
      placeholderColor: schemeTokens.foregroundMuted,
      linkColor: schemeTokens.ramps.brand.step11,
      markerColor: schemeTokens.foregroundMuted,
      syntaxColor: schemeTokens.ramps.neutral.step9,
      codeBackground: schemeTokens.ramps.neutral.step3,
      codeColor: schemeTokens.ramps.neutral.step12,
      codeBlockBackground: schemeTokens.ramps.neutral.step2,
      codeBlockBorder: schemeTokens.borderSubtle,
      quoteBorderColor: schemeTokens.ramps.brand.step7,
      quoteColor: schemeTokens.foregroundMuted,
      dividerColor: schemeTokens.borderSubtle,
      checkboxBorderColor: schemeTokens.borderStrong,
      checkboxCheckedBackground: schemeTokens.ramps.brand.step9,
      checkboxCheckColor: schemeTokens.ramps.brand.onSolid,
      radius: tokens.radii.sm,
      blockSpacing: Math.round(fontSize * 0.75),
      listIndent: Math.round(fontSize * 1.5),
      padding: 12,
    };
  }

  static rootStyle(uiFontFamily: string, style: PrimitiveStyle | undefined): PrimitiveStyle {
    const base: PrimitiveStyle = {
      position: "relative",
      display: "flex",
      flexDirection: "column",
      width: "100%",
      fontFamily: uiFontFamily,
    };
    return style === undefined ? base : { ...base, ...style };
  }

  static toolbarStyle(schemeTokens: SchemeTokenSet): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 2,
      paddingBlock: 6,
      paddingInline: 8,
      borderWidth: 0,
      borderBottomWidth: 1,
      borderStyle: "solid",
      borderBottomColor: schemeTokens.ramps.neutral.step5,
    };
  }

  static toolbarSeparatorStyle(schemeTokens: SchemeTokenSet): PrimitiveStyle {
    return {
      width: 1,
      height: 18,
      marginInline: 4,
      backgroundColor: schemeTokens.ramps.neutral.step5,
    };
  }

  static toolbarButtonStyle(options: {
    readonly active: boolean;
    readonly enabled: boolean;
    readonly faded: boolean;
    readonly hovered: boolean;
    readonly pressed: boolean;
    readonly reducedMotion: boolean;
    readonly tokens: CompiledTokenSet;
    readonly schemeTokens: SchemeTokenSet;
  }): PrimitiveStyle {
    const { active, enabled, faded, hovered, pressed, reducedMotion, tokens, schemeTokens } =
      options;
    const neutral = schemeTokens.ramps.neutral;
    const brand = schemeTokens.ramps.brand;
    let backgroundColor = "transparent";
    let color = neutral.step11;
    if (active) {
      backgroundColor = hovered && enabled ? brand.step5 : brand.step4;
      color = brand.step11;
    } else if (hovered && enabled) {
      backgroundColor = neutral.step3;
      color = neutral.step12;
    }
    return {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: 28,
      height: 28,
      padding: 0,
      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
      borderWidth: 0,
      backgroundColor,
      color,
      opacity: faded ? tokens.config.interaction.disabledOpacity : 1,
      cursor: enabled ? "pointer" : "not-allowed",
      transform: pressed && enabled && !reducedMotion ? "scale(0.94)" : undefined,
      transition: reducedMotion ? undefined : RichTextEditorStyleResolver.#TRANSITION,
    };
  }

  static panelStyle(schemeTokens: SchemeTokenSet): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 6,
      paddingBlock: 6,
      paddingInline: 8,
      borderWidth: 0,
      borderBottomWidth: 1,
      borderStyle: "solid",
      borderBottomColor: schemeTokens.ramps.neutral.step5,
      backgroundColor: schemeTokens.ramps.neutral.step2,
    };
  }

  static panelInputStyle(
    config: ResolvedVolouxConfig,
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
    invalid: boolean,
  ): PrimitiveStyle {
    return {
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: 140,
      minWidth: 0,
      height: 28,
      paddingInline: 8,
      borderWidth: 1,
      borderStyle: "solid",
      borderColor: invalid ? schemeTokens.ramps.danger.step8 : schemeTokens.borderSubtle,
      borderRadius: InputSurfaceStyleResolver.resolvePartRadius(tokens, "sm"),
      backgroundColor: schemeTokens.surface,
      color: schemeTokens.foreground,
      fontFamily: config.typography.fontFamily[config.typography.roles.ui].join(", "),
      fontSize: tokens.typography.sm.fontSize,
      outline: "none",
    };
  }

  static panelButtonStyle(
    config: ResolvedVolouxConfig,
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
    primary: boolean,
  ): PrimitiveStyle {
    return {
      display: "inline-flex",
      alignItems: "center",
      gap: 4,
      height: 28,
      paddingInline: 10,
      borderWidth: primary ? 0 : 1,
      borderStyle: "solid",
      borderColor: schemeTokens.borderSubtle,
      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
      backgroundColor: primary ? schemeTokens.ramps.brand.step9 : "transparent",
      color: primary ? schemeTokens.ramps.brand.onSolid : schemeTokens.foreground,
      fontSize: tokens.typography.sm.fontSize,
      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      cursor: "pointer",
      textDecoration: "none",
    };
  }

  static linkHrefStyle(tokens: CompiledTokenSet, schemeTokens: SchemeTokenSet): PrimitiveStyle {
    return {
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
      overflow: "hidden",
      textOverflow: "ellipsis",
      whiteSpace: "nowrap",
      fontSize: tokens.typography.sm.fontSize,
      color: schemeTokens.ramps.brand.step11,
    };
  }

  static footerStyle(schemeTokens: SchemeTokenSet): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 12,
      paddingBlock: 6,
      paddingInline: 12,
      borderWidth: 0,
      borderTopWidth: 1,
      borderStyle: "solid",
      borderTopColor: schemeTokens.ramps.neutral.step4,
    };
  }

  static footerTextStyle(
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
    overLimit: boolean,
  ): PrimitiveStyle {
    return {
      fontSize: tokens.typography.xs.fontSize,
      color: overLimit ? schemeTokens.ramps.danger.step11 : schemeTokens.foregroundMuted,
      fontVariantNumeric: "tabular-nums",
    };
  }

  static slashMenuContainerStyle(config: ResolvedVolouxConfig): PrimitiveStyle {
    return {
      position: "absolute",
      top: "100%",
      insetInlineStart: 0,
      width: "100%",
      maxWidth: 300,
      marginTop: 6,
      zIndex: config.layout.zIndex.dropdown,
    };
  }

  static slashMenuFrameStyle(direction: "ltr" | "rtl", reducedMotion: boolean): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "column",
      gap: 2,
      padding: 6,
      maxHeight: 320,
      overflowY: "auto",
      transformOrigin: direction === "rtl" ? "top right" : "top left",
      animation: reducedMotion
        ? undefined
        : "vx-scale-in var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
    };
  }

  static slashItemStyle(
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
    highlighted: boolean,
  ): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      paddingBlock: 6,
      paddingInline: 8,
      borderRadius: tokens.radii.sm,
      borderWidth: 0,
      backgroundColor: highlighted ? schemeTokens.ramps.brand.step3 : "transparent",
      cursor: "pointer",
      textAlign: "start",
    };
  }

  static slashIconStyle(tokens: CompiledTokenSet, schemeTokens: SchemeTokenSet): PrimitiveStyle {
    return {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: 28,
      height: 28,
      flexShrink: 0,
      borderRadius: tokens.radii.sm,
      borderWidth: 1,
      borderStyle: "solid",
      borderColor: schemeTokens.borderSubtle,
      backgroundColor: schemeTokens.surface,
      color: schemeTokens.foreground,
    };
  }

  static slashLabelStyle(
    config: ResolvedVolouxConfig,
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
  ): PrimitiveStyle {
    return {
      fontSize: tokens.typography.sm.fontSize,
      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      color: schemeTokens.foreground,
    };
  }

  static slashDescriptionStyle(
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
  ): PrimitiveStyle {
    return { fontSize: tokens.typography.xs.fontSize, color: schemeTokens.foregroundMuted };
  }

  static surfaceHeights(
    theme: RichTextInputTheme,
    minRows: number | undefined,
    maxRows: number | undefined,
  ): { readonly minHeight: number; readonly maxHeight: number | undefined } {
    const rows = Math.max(1, minRows ?? 5);
    return {
      minHeight: rows * theme.lineHeight + theme.padding * 2,
      maxHeight:
        maxRows === undefined
          ? undefined
          : Math.max(rows, maxRows) * theme.lineHeight + theme.padding * 2,
    };
  }
}
