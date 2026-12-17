import { BaseStyleResolver } from "@voloux/ui/core";

import { FontWeightStyleResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CodeSyntaxToken } from "../../../shared/index.js";
import type { DiffViewerStyleInput } from "../types/diff_viewer_style_input.js";
import type { DiffViewerStyles } from "../types/diff_viewer_styles.js";

export class DiffViewerStyleResolver extends BaseStyleResolver<
  DiffViewerStyleInput,
  DiffViewerStyles
> {
  static readonly instance = new DiffViewerStyleResolver();

  resolve(input: DiffViewerStyleInput): DiffViewerStyles {
    const { config, tokens, scheme, splitPercent, splitHitWidthPx, reducedMotion, style } = input;
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    const monoFont = config.typography.fontFamily.mono.join(", ");
    const semibold = FontWeightStyleResolver.resolve(config.typography.weights.semibold);
    const medium = FontWeightStyleResolver.resolve(config.typography.weights.medium);
    const space1 = tokens.spacing["1"] ?? 4;
    const space2 = tokens.spacing["2"] ?? 8;
    const space25 = tokens.spacing["2.5"] ?? 10;
    const space3 = tokens.spacing["3"] ?? 12;

    const resolveSyntaxColor = (kind: CodeSyntaxToken["kind"]): string => {
      switch (kind) {
        case "keyword": {
          return schemeTokens.ramps.brand.step11;
        }
        case "string": {
          return schemeTokens.ramps.success.step11;
        }
        case "number": {
          return schemeTokens.ramps.warning.step11;
        }
        case "type": {
          return schemeTokens.ramps.info.step11;
        }
        case "comment":
        case "punctuation": {
          return schemeTokens.foregroundMuted;
        }
        case "plain": {
          return schemeTokens.foreground;
        }
      }
    };

    const resolveModeButtonStyle = (
      selected: boolean,
      indicatorReady: boolean,
    ): PrimitiveStyle => ({
      position: "relative",
      zIndex: 1,
      display: "inline-flex",
      alignItems: "center",
      paddingInline: space25,
      paddingBlock: space1,
      borderRadius: tokens.radii.sm,
      borderWidth: 0,
      backgroundColor: selected && !indicatorReady ? schemeTokens.canvas : "transparent",
      boxShadow: selected && !indicatorReady ? "0 1px 2px rgba(0, 0, 0, 0.14)" : undefined,
      cursor: "pointer",
      transition: reducedMotion
        ? undefined
        : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    });

    const resolveModeButtonTextStyle = (selected: boolean): PrimitiveStyle => ({
      fontFamily: sansFont,
      fontSize: tokens.typography.xs.fontSize,
      fontWeight: selected ? semibold : medium,
      color: selected ? schemeTokens.foreground : schemeTokens.foregroundMuted,
    });

    const resolveSplitRowStyle = (isActiveHunk: boolean, isHovered: boolean): PrimitiveStyle => ({
      display: "grid",
      gridTemplateColumns: `${String(splitPercent)}% ${String(100 - splitPercent)}%`,
      width: "100%",
      outline: isActiveHunk ? `1px solid ${schemeTokens.ramps.brand.step8}` : undefined,
      backgroundColor: isHovered ? schemeTokens.ramps.neutral.step2 : "transparent",
      transition: reducedMotion
        ? undefined
        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    });

    const resolveSplitLeftCellStyle = (isRemoved: boolean): PrimitiveStyle => ({
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      paddingInline: space2,
      backgroundColor: isRemoved ? schemeTokens.ramps.danger.step3 : "transparent",
      borderInlineEndWidth: 1,
      borderInlineEndStyle: "solid",
      borderInlineEndColor: schemeTokens.borderSubtle,
      gap: space2,
    });

    const resolveSplitRightCellStyle = (isAdded: boolean): PrimitiveStyle => ({
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      paddingInline: space2,
      backgroundColor: isAdded ? schemeTokens.ramps.success.step3 : "transparent",
      gap: space2,
    });

    const resolveCommentButtonStyle = (visible: boolean): PrimitiveStyle => ({
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: 18,
      height: 18,
      borderRadius: tokens.radii.xs,
      borderWidth: 0,
      backgroundColor: schemeTokens.ramps.brand.step3,
      cursor: "pointer",
      flexShrink: 0,
      opacity: visible ? 1 : 0,
      transition: reducedMotion
        ? undefined
        : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    });

    const resolveMarkerStyle = (kind: "equal" | "added" | "removed"): PrimitiveStyle => {
      let color = schemeTokens.foregroundMuted;
      if (kind === "added") {
        color = schemeTokens.ramps.success.step11;
      } else if (kind === "removed") {
        color = schemeTokens.ramps.danger.step11;
      }
      return {
        width: 12,
        color,
        fontFamily: monoFont,
        fontVariantNumeric: "tabular-nums",
        flexShrink: 0,
      };
    };

    const resolveUnifiedRowStyle = (
      rowType: "equal" | "added" | "removed",
      isActiveHunk: boolean,
      isHovered: boolean,
      isDragSelected: boolean,
    ): PrimitiveStyle => {
      let baseBg = "transparent";
      if (rowType === "added") {
        baseBg = schemeTokens.ramps.success.step3;
      } else if (rowType === "removed") {
        baseBg = schemeTokens.ramps.danger.step3;
      }

      let effectiveRowBg = baseBg;
      if (isDragSelected) {
        effectiveRowBg = schemeTokens.ramps.brand.step3;
      } else if (baseBg === "transparent" && isHovered) {
        effectiveRowBg = schemeTokens.ramps.neutral.step2;
      }

      return {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        paddingInline: space2,
        outline: isActiveHunk ? `1px solid ${schemeTokens.ramps.brand.step8}` : undefined,
        backgroundColor: effectiveRowBg,
        transition: reducedMotion
          ? undefined
          : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        gap: space2,
      };
    };

    return {
      frameStyle: {
        display: "flex",
        flexDirection: "column",
        width: "100%",
        boxSizing: "border-box",
        overflow: "hidden",
        ...style,
      },
      regionStyle: { display: "flex", flexDirection: "column", width: "100%" },
      headerRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingInline: space3,
        paddingBlock: space2,
        borderWidth: 0,
        borderBottomWidth: 1,
        borderStyle: "solid",
        borderBottomColor: schemeTokens.borderSubtle,
        gap: space2,
      },
      headerLeftStyle: { display: "flex", flexDirection: "row", alignItems: "center", gap: space3 },
      titleTextStyle: {
        fontFamily: monoFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: semibold,
        color: schemeTokens.foreground,
      },
      statsGroupStyle: {
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        gap: space2,
      },
      additionsTextStyle: {
        fontFamily: monoFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: semibold,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.ramps.success.step11,
      },
      deletionsTextStyle: {
        fontFamily: monoFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: semibold,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.ramps.danger.step11,
      },
      modeGroupStyle: {
        position: "relative",
        display: "inline-flex",
        flexDirection: "row",
        padding: 3,
        borderRadius: tokens.radii.md,
        backgroundColor: schemeTokens.ramps.neutral.step3,
        gap: 2,
      },
      modeIndicatorBaseStyle: {
        position: "absolute",
        top: 0,
        left: 0,
        borderRadius: tokens.radii.sm,
        backgroundColor: schemeTokens.canvas,
        boxShadow:
          scheme === "dark" ? "0 1px 2px rgba(0, 0, 0, 0.32)" : "0 1px 2px rgba(0, 0, 0, 0.08)",
        boxSizing: "border-box",
        pointerEvents: "none",
        zIndex: 0,
      },
      bodyStyle: {
        position: "relative",
        display: "flex",
        flexDirection: "column",
        width: "100%",
        overflowX: "auto",
        fontFamily: monoFont,
        fontSize: tokens.typography.xs.fontSize,
        lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
        animation: reducedMotion
          ? undefined
          : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
      },
      splitDividerStyle: {
        position: "absolute",
        top: 0,
        bottom: 0,
        // Centred with calc rather than a physical translateX so it also sits on the
        // pane boundary in RTL.
        insetInlineStart: `calc(${String(splitPercent)}% - ${String(splitHitWidthPx / 2)}px)`,
        width: splitHitWidthPx,
        cursor: "col-resize",
        touchAction: "none",
        zIndex: 3,
      },
      splitHudStyle: {
        position: "absolute",
        top: 6,
        left: "50%",
        transform: "translateX(-50%)",
        paddingInline: 6,
        paddingBlock: 2,
        borderRadius: tokens.radii.sm,
        backgroundColor: schemeTokens.ramps.neutral.step12,
        pointerEvents: "none",
        whiteSpace: "nowrap",
      },
      splitHudTextStyle: {
        fontFamily: monoFont,
        fontSize: 10,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.ramps.neutral.step1,
      },
      foldedRowStyle: {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        paddingBlock: space1,
        backgroundColor: schemeTokens.ramps.neutral.step2,
        borderWidth: 0,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderStyle: "solid",
        borderColor: schemeTokens.borderSubtle,
      },
      foldedButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        gap: space1,
        paddingInline: space2,
        paddingBlock: 2,
        borderRadius: tokens.radii.sm,
        borderWidth: 0,
        backgroundColor: "transparent",
        cursor: "pointer",
      },
      foldedTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: medium,
        color: schemeTokens.ramps.brand.step11,
      },
      lineNumberStyle: {
        minWidth: 28,
        textAlign: "right",
        color: schemeTokens.foregroundMuted,
        fontFamily: monoFont,
        fontVariantNumeric: "tabular-nums",
        flexShrink: 0,
      },
      codeCellStyle: { flex: 1 },
      codeTextStyle: { whiteSpace: "pre", fontFamily: monoFont, color: schemeTokens.foreground },
      commentIconColor: schemeTokens.ramps.brand.step11,
      resolveModeButtonStyle,
      resolveModeButtonTextStyle,
      resolveSplitRowStyle,
      resolveSplitLeftCellStyle,
      resolveSplitRightCellStyle,
      resolveCommentButtonStyle,
      resolveMarkerStyle,
      resolveUnifiedRowStyle,
      resolveSyntaxColor,
    };
  }
}
