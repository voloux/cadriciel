import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  ComponentTokenOverrideResolver,
  FontWeightStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";

import type { ResolvedVolouxConfig } from "@voloux/ui/config";
import type { PrimitiveStyle, RichTextInputTheme } from "@voloux/ui/primitives";
import type { CompiledTokenSet, SchemeTokenSet } from "@voloux/ui/tokens";

import type { AnchoredPanelPosition } from "../../../shared/index.js";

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
      codeBackground: TonalFillResolver.resolve(schemeTokens),
      codeColor: schemeTokens.foreground,
      codeBlockBackground: TonalFillResolver.resolve(schemeTokens),
      codeBlockBorder: BorderStyleResolver.resolveColor(
        tokens,
        schemeTokens,
        schemeTokens.borderSubtle,
      ),
      quoteBorderColor: schemeTokens.ramps.brand.step7,
      quoteColor: schemeTokens.foregroundMuted,
      dividerColor: schemeTokens.borderSubtle,
      checkboxBorderColor: BorderStyleResolver.resolveColor(
        tokens,
        schemeTokens,
        schemeTokens.borderStrong,
      ),
      checkboxCheckedBackground: schemeTokens.ramps.brand.step9,
      checkboxCheckColor: schemeTokens.ramps.brand.onSolid,
      radius: tokens.radii.sm,
      borderWidth: BorderStyleResolver.resolveWidth(tokens),
      blockSpacing: Math.round(fontSize * 0.75),
      listIndent: Math.round(fontSize * 1.5),
      padding: tokens.spacing["3"] ?? 12,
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

  static toolbarStyle(tokens: CompiledTokenSet, schemeTokens: SchemeTokenSet): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: tokens.spacing["0.5"] ?? 2,
      paddingBlock: tokens.spacing["1.5"] ?? 6,
      paddingInline: tokens.spacing["2"] ?? 8,
      borderWidth: 0,
      borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
      borderStyle: "solid",
      borderBottomColor: schemeTokens.borderSubtle,
    };
  }

  static toolbarSeparatorStyle(
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
  ): PrimitiveStyle {
    return {
      width: BorderStyleResolver.resolveWidth(tokens),
      height: TextScaleResolver.resolveRoom(tokens, 18),
      marginInline: tokens.spacing["1"] ?? 4,
      backgroundColor: schemeTokens.borderSubtle,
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
    const brand = schemeTokens.ramps.brand;
    let backgroundColor = "transparent";
    let color = schemeTokens.foregroundMuted;
    if (active) {
      backgroundColor = hovered && enabled ? brand.step5 : brand.step4;
      color = brand.step11;
    } else if (hovered && enabled) {
      backgroundColor = TonalFillResolver.resolve(schemeTokens);
      color = schemeTokens.foreground;
    }
    return {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: TextScaleResolver.resolveRoom(tokens, 28),
      height: TextScaleResolver.resolveRoom(tokens, 28),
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

  /** Fields of the link panel share the row and wrap when it gets narrow. */
  static readonly PANEL_FIELD_STYLE: PrimitiveStyle = {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 140,
    width: "auto",
    minWidth: 0,
  };

  static panelStyle(tokens: CompiledTokenSet, schemeTokens: SchemeTokenSet): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: tokens.spacing["1.5"] ?? 6,
      paddingBlock: tokens.spacing["1.5"] ?? 6,
      paddingInline: tokens.spacing["2"] ?? 8,
      borderWidth: 0,
      borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
      borderStyle: "solid",
      borderBottomColor: schemeTokens.borderSubtle,
      backgroundColor: "transparent",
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
      gap: tokens.spacing["1"] ?? 4,
      height: TextScaleResolver.resolveRoom(tokens, 28),
      paddingInline: tokens.spacing["2.5"] ?? 10,
      ...(primary
        ? BorderStyleResolver.resolveSolid(tokens, schemeTokens)
        : BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.borderSubtle)),
      borderRadius: ButtonRadiusResolver.resolve(tokens, "sm"),
      backgroundColor: primary ? schemeTokens.ramps.brand.step9 : "transparent",
      color: primary ? schemeTokens.ramps.brand.onSolid : schemeTokens.foreground,
      fontSize: tokens.typography.sm.fontSize,
      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      cursor: "pointer",
      textDecoration: "none",
      ...UiLabelStyleResolver.resolveButton(config),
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

  static footerStyle(tokens: CompiledTokenSet, schemeTokens: SchemeTokenSet): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: tokens.spacing["3"] ?? 12,
      paddingBlock: tokens.spacing["1.5"] ?? 6,
      paddingInline: tokens.spacing["3"] ?? 12,
      borderWidth: 0,
      borderTopWidth: BorderStyleResolver.resolveWidth(tokens),
      borderStyle: "solid",
      borderTopColor: schemeTokens.borderSubtle,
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

  static slashMenuFrameStyle(
    tokens: CompiledTokenSet,
    position: Pick<AnchoredPanelPosition, "maxHeight" | "transformOrigin">,
    reducedMotion: boolean,
  ): PrimitiveStyle {
    return {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["0.5"] ?? 2,
      width: 300,
      maxWidth: "100%",
      maxHeight: position.maxHeight,
      boxSizing: "border-box",
      padding: tokens.spacing["1.5"] ?? 6,
      overflowY: "auto",
      transformOrigin: position.transformOrigin,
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
      gap: tokens.spacing["2.5"] ?? 10,
      flexShrink: 0,
      paddingBlock: tokens.spacing["1.5"] ?? 6,
      paddingInline: tokens.spacing["2"] ?? 8,
      borderRadius: ComponentTokenOverrideResolver.resolveRowRadius(
        tokens,
        "popoverRadius",
        tokens.radii.md,
        tokens.spacing["1.5"] ?? 6,
      ),
      borderWidth: 0,
      backgroundColor: highlighted
        ? TonalFillResolver.resolve(schemeTokens, "subtle", "brand")
        : "transparent",
      cursor: "pointer",
      textAlign: "start",
    };
  }

  static slashIconStyle(tokens: CompiledTokenSet, schemeTokens: SchemeTokenSet): PrimitiveStyle {
    return {
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: TextScaleResolver.resolveRoom(tokens, 28),
      height: TextScaleResolver.resolveRoom(tokens, 28),
      flexShrink: 0,
      borderRadius: tokens.radii.sm,
      ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.borderSubtle),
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
      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
      fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.medium),
      color: schemeTokens.foreground,
    };
  }

  static slashDescriptionStyle(
    tokens: CompiledTokenSet,
    schemeTokens: SchemeTokenSet,
  ): PrimitiveStyle {
    return {
      fontSize: tokens.typography.xs.fontSize,
      lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
      color: schemeTokens.foregroundMuted,
    };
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
