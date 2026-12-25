import { BaseStyleResolver } from "@voloux/ui/core";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  LineNumberStyleResolver,
  MicroTextStyleResolver,
  SegmentedStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { CodeSyntaxToken } from "../../../shared/index.js";
import type { DiffViewerStyleInput } from "../types/diff_viewer_style_input.js";
import type { DiffViewerStyles } from "../types/diff_viewer_styles.js";

export class DiffViewerStyleResolver extends BaseStyleResolver<
  DiffViewerStyleInput,
  DiffViewerStyles
> {
  static readonly instance = new DiffViewerStyleResolver();
  static readonly #COMMENT_BUTTON_SIZE = 18;

  resolve(input: DiffViewerStyleInput): DiffViewerStyles {
    const {
      config,
      tokens,
      scheme,
      lineCount,
      splitPercent,
      splitHitWidthPx,
      reducedMotion,
      style,
    } = input;
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    const monoFont = config.typography.fontFamily.mono.join(", ");
    const semibold = FontWeightStyleResolver.resolve(config.typography.weights.semibold);
    const medium = FontWeightStyleResolver.resolve(config.typography.weights.medium);
    const space1 = tokens.spacing["1"] ?? 4;
    const space2 = tokens.spacing["2"] ?? 8;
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

    const segmented = SegmentedStyleResolver.resolve({ tokens, schemeTokens, reducedMotion });

    const resolveSplitRowStyle = (isActiveHunk: boolean, isHovered: boolean): PrimitiveStyle => ({
      display: "grid",
      gridTemplateColumns: `${String(splitPercent)}% ${String(100 - splitPercent)}%`,
      width: "100%",
      outline: isActiveHunk ? `1px solid ${schemeTokens.ramps.brand.step8}` : undefined,
      backgroundColor: isHovered ? TonalFillResolver.resolve(schemeTokens) : "transparent",
      transition: reducedMotion
        ? undefined
        : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    });

    const resolveSplitLeftCellStyle = (isRemoved: boolean): PrimitiveStyle => ({
      display: "flex",
      flexDirection: "row",
      // Long lines wrap, and their number stays next to the first part.
      alignItems: "flex-start",
      paddingInline: space2,
      backgroundColor: isRemoved ? schemeTokens.ramps.danger.step3 : "transparent",
      borderInlineEndWidth: BorderStyleResolver.resolveWidth(tokens),
      borderInlineEndStyle: "solid",
      borderInlineEndColor: schemeTokens.borderSubtle,
      gap: space2,
    });

    const resolveSplitRightCellStyle = (isAdded: boolean): PrimitiveStyle => ({
      display: "flex",
      flexDirection: "row",
      alignItems: "flex-start",
      paddingInline: space2,
      backgroundColor: isAdded ? schemeTokens.ramps.success.step3 : "transparent",
      gap: space2,
    });

    const resolveCommentButtonStyle = (visible: boolean): PrimitiveStyle => ({
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      width: DiffViewerStyleResolver.#COMMENT_BUTTON_SIZE,
      height: DiffViewerStyleResolver.#COMMENT_BUTTON_SIZE,
      marginTop: Math.max(
        0,
        (tokens.typography.sm.lineHeight - DiffViewerStyleResolver.#COMMENT_BUTTON_SIZE) / 2,
      ),
      borderRadius: ButtonRadiusResolver.resolve(tokens, "xs"),
      borderWidth: 0,
      backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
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
        width: TextScaleResolver.resolve(tokens, 12),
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
        effectiveRowBg = TonalFillResolver.resolve(schemeTokens, "subtle", "brand");
      } else if (baseBg === "transparent" && isHovered) {
        effectiveRowBg = TonalFillResolver.resolve(schemeTokens);
      }

      return {
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-start",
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
      regionStyle: {
        display: "flex",
        flexDirection: "column",
        width: "100%",
        borderRadius: "inherit",
      },
      headerRowStyle: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        paddingInline: space3,
        paddingBlock: space2,
        borderWidth: 0,
        borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
        borderStyle: "solid",
        borderBottomColor: schemeTokens.borderSubtle,
        gap: space2,
      },
      headerLeftStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: space3,
        minWidth: 0,
      },
      titleTextStyle: {
        flexShrink: 1,
        minWidth: 0,
        // Titles are often file paths, which have no spaces to break at.
        overflowWrap: "anywhere",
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
      modeGroupStyle: segmented.trackStyle,
      modeIndicatorBaseStyle: segmented.indicatorStyle,
      bodyStyle: {
        position: "relative",
        display: "flex",
        flexDirection: "column",
        width: "100%",
        fontFamily: monoFont,
        fontSize: tokens.typography.xs.fontSize,
        lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
        animation: reducedMotion
          ? undefined
          : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
      },
      splitSpanStyle: { width: "100%", height: 0 },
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
        paddingInline: tokens.spacing["1.5"] ?? 6,
        paddingBlock: tokens.spacing["0.5"] ?? 2,
        borderRadius: tokens.radii.sm,
        backgroundColor: schemeTokens.ramps.neutral.step12,
        pointerEvents: "none",
        whiteSpace: "nowrap",
      },
      splitHudTextStyle: {
        fontFamily: monoFont,
        fontSize: MicroTextStyleResolver.resolveFontSize(tokens),
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.ramps.neutral.step1,
      },
      foldedRowStyle: {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        paddingBlock: space1,
        backgroundColor: TonalFillResolver.resolve(schemeTokens),
        borderWidth: 0,
        borderTopWidth: BorderStyleResolver.resolveWidth(tokens),
        borderBottomWidth: BorderStyleResolver.resolveWidth(tokens),
        borderStyle: "solid",
        borderColor: schemeTokens.borderSubtle,
      },
      foldedButtonStyle: {
        display: "inline-flex",
        alignItems: "center",
        gap: space1,
        paddingInline: space2,
        paddingBlock: tokens.spacing["0.5"] ?? 2,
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
        ...UiLabelStyleResolver.resolveButton(config),
      },
      lineNumberStyle: {
        // Three digits at least, so the two columns stay apart in short texts.
        ...LineNumberStyleResolver.resolve(Math.max(100, lineCount), tokens.typography.xs.fontSize),
        color: schemeTokens.foregroundMuted,
        fontFamily: monoFont,
      },
      codeCellStyle: { flex: 1, minWidth: 0 },
      commentSpacerStyle: { width: DiffViewerStyleResolver.#COMMENT_BUTTON_SIZE, flexShrink: 0 },
      codeTextStyle: {
        whiteSpace: "pre-wrap",
        overflowWrap: "anywhere",
        fontFamily: monoFont,
        color: schemeTokens.foreground,
      },
      commentIconColor: schemeTokens.ramps.brand.step11,
      resolveModeButtonStyle: (selected: boolean, hasIndicator: boolean): PrimitiveStyle =>
        segmented.resolveSegmentStyle({ selected, hasIndicator }),
      resolveModeButtonTextStyle: segmented.resolveSegmentTextStyle,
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
