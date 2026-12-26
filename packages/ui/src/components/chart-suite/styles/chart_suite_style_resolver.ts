import { BaseStyleResolver } from "@voloux/ui/core";
import { BackdropColorResolver } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  FittedWidthStyleResolver,
  FontWeightStyleResolver,
  HeadingTextStyleResolver,
  MicroTextStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";
import { chartSuiteDefaults } from "../constants/chart_suite_defaults.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

import type { ChartAxisLabel } from "../types/chart_axis_label.js";
import type { ChartMark } from "../types/chart_mark.js";
import type { ChartSuiteState } from "../types/chart_suite_state.js";
import type { ChartSuiteStyleInput } from "../types/chart_suite_style_input.js";
import type { ChartSuiteStyles } from "../types/chart_suite_styles.js";

export class ChartSuiteStyleResolver extends BaseStyleResolver<
  ChartSuiteStyleInput,
  ChartSuiteStyles
> {
  static resolveSwatchStyle(color: string, radiusFull: number): PrimitiveStyle {
    return { width: 8, height: 8, borderRadius: radiusFull, backgroundColor: color, flexShrink: 0 };
  }

  static resolveRadialLegendItemStyle(
    state: Readonly<ChartSuiteState>,
    index: number,
    tokens: Pick<CompiledTokenSet, "spacing">,
  ): PrimitiveStyle {
    return {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      flexShrink: 1,
      gap: tokens.spacing["1.5"] ?? 6,
      paddingInline: tokens.spacing["2"] ?? 8,
      paddingBlock: tokens.spacing["1"] ?? 4,
      opacity: state.hoveredIndex !== null && state.hoveredIndex !== index ? 0.45 : 1,
      transition: state.reducedMotion
        ? undefined
        : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    };
  }

  static resolveSeriesLegendButtonStyle(options: {
    readonly tokens: CompiledTokenSet;
    readonly scheme: "light" | "dark";
    readonly reducedMotion: boolean;
    readonly isHidden: boolean;
    readonly isDimmed: boolean;
  }): PrimitiveStyle {
    const schemeTokens = options.tokens[options.scheme];
    return {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      flexShrink: 1,
      gap: options.tokens.spacing["1.5"] ?? 6,
      paddingInline: options.tokens.spacing["2"] ?? 8,
      paddingBlock: options.tokens.spacing["1"] ?? 4,
      borderRadius: options.tokens.radii.sm,
      ...BorderStyleResolver.resolve(options.tokens, schemeTokens, schemeTokens.borderSubtle),
      backgroundColor: schemeTokens.canvas,
      opacity: options.isHidden || options.isDimmed ? 0.45 : 1,
      transition: options.reducedMotion
        ? undefined
        : "opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      cursor: "pointer",
    };
  }

  /** The part of a category, which takes the focus. Round where its mark is a point or a slice. */
  static resolveSliceButtonStyle(
    mark: ChartMark,
    isRound: boolean,
    radiusFull: number,
  ): PrimitiveStyle {
    return {
      position: "absolute",
      left: mark.left,
      top: mark.top,
      width: mark.width,
      height: mark.height,
      backgroundColor: "transparent",
      borderWidth: 0,
      borderRadius: isRound ? radiusFull : undefined,
      padding: 0,
      cursor: "pointer",
    };
  }

  /** `previousY` is the place of the tick above, if there is one. */
  static resolveYTickStyle(
    styles: ChartSuiteStyles,
    labelHeight: number,
    y: number,
    previousY: number | undefined,
  ): PrimitiveStyle {
    return {
      ...styles.yTickBaseStyle,
      marginTop: previousY === undefined ? y - labelHeight / 2 : y - previousY - labelHeight,
    };
  }

  static resolveXTickStyle(styles: ChartSuiteStyles, label: ChartAxisLabel): PrimitiveStyle {
    return {
      ...styles.xTickStyle,
      marginLeft: label.offset,
      width: label.width,
      textAlign: label.align,
    };
  }

  static resolve(input: ChartSuiteStyleInput): ChartSuiteStyles {
    const { tokens, config, scheme, state, explicitWidth, isTooltipVisible, style } = input;
    const schemeTokens = tokens[scheme];
    const uiFontFamily = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    const monoFontFamily = config.typography.fontFamily.mono.join(", ");

    const palette: readonly string[] = [
      schemeTokens.ramps.brand.step9,
      schemeTokens.ramps.secondary.step9,
      schemeTokens.ramps.accent.step9,
      schemeTokens.ramps.info.step9,
      schemeTokens.ramps.brand.step11,
      schemeTokens.ramps.secondary.step7,
      schemeTokens.ramps.accent.step11,
      schemeTokens.ramps.neutral.step9,
    ];

    const baseRootStyle: PrimitiveStyle = {
      display: "flex",
      flexDirection: "column",
      gap: tokens.spacing["3"] ?? 12,
      ...FittedWidthStyleResolver.resolveGiven(
        state.type === "sparkline" && explicitWidth !== undefined ? explicitWidth : "100%",
      ),
      boxSizing: "border-box",
    };

    const axisGap = tokens.spacing["1.5"] ?? 6;
    const axisRoom = state.yTicks.length > 0 ? chartSuiteDefaults.yAxisMinWidth + axisGap : 0;
    const brushStart = state.marks[state.brushRange?.[0] ?? -1];
    const brushEnd = state.marks[state.brushRange?.[1] ?? -1];
    const brushStyle: PrimitiveStyle | undefined =
      brushStart !== undefined && brushEnd !== undefined
        ? {
            position: "absolute",
            top: 0,
            bottom: 0,
            left: brushStart.left,
            width: brushEnd.left + brushEnd.width - brushStart.left,
            backgroundColor: TonalFillResolver.resolve(schemeTokens, "medium", "brand"),
            opacity: 0.45,
            borderInlineStartWidth: 1,
            borderInlineEndWidth: 1,
            borderStyle: "solid",
            borderColor: schemeTokens.ramps.brand.step9,
            pointerEvents: "none",
          }
        : undefined;

    return {
      palette,
      gridColor: schemeTokens.borderSubtle,
      crosshairColor: schemeTokens.foregroundMuted,
      sliceSeparatorColor: BackdropColorResolver.resolve(schemeTokens),
      brandColor: schemeTokens.ramps.brand.step9,
      rootStyle: style !== undefined ? { ...baseRootStyle, ...style } : baseRootStyle,
      headerStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: tokens.spacing["2"] ?? 8,
      },
      titleStyle: {
        ...HeadingTextStyleResolver.resolve(config, tokens.typography.sm),
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        color: schemeTokens.foreground,
      },
      tableToggleStyle: {
        flexShrink: 0,
        paddingInline: tokens.spacing["2.5"] ?? 10,
        paddingBlock: tokens.spacing["0.5"] ?? 2,
        minHeight: 28,
        borderRadius: tokens.radii.sm,
        ...BorderStyleResolver.resolve(tokens, schemeTokens, schemeTokens.borderSubtle),
        backgroundColor: schemeTokens.canvas,
        color: schemeTokens.foreground,
        display: "inline-flex",
        alignItems: "center",
        cursor: "pointer",
      },
      tableToggleTextStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foreground,
        whiteSpace: "nowrap",
        ...UiLabelStyleResolver.resolveButton(config),
      },
      stageStyle: {
        position: "relative",
        width: state.effectiveWidth,
        height: state.height,
        touchAction: state.type !== "sparkline" && state.scrubbingEnabled ? "pan-y" : undefined,
      },
      brushStyle,
      sliceOverlayStyle: { position: "absolute", inset: 0 },
      tooltipPlaceStyle: {
        position: "absolute",
        left: 0,
        top: 0,
        transform: `translate3d(${String(state.tooltipLeft)}px, ${String(state.tooltipTop)}px, 0)`,
        transition: state.reducedMotion
          ? undefined
          : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
        pointerEvents: "none",
      },
      tooltipStyle: {
        transform: `scale(${isTooltipVisible ? "1" : "0.96"})`,
        opacity: isTooltipVisible ? 1 : 0,
        transition: state.reducedMotion
          ? undefined
          : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        padding: tokens.spacing["2"] ?? 8,
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["1"] ?? 4,
      },
      tooltipTitleStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        color: schemeTokens.foreground,
      },
      tooltipRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        gap: tokens.spacing["1.5"] ?? 6,
      },
      tooltipTextStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foregroundMuted,
      },
      tableFrameStyle: {
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        animation: state.reducedMotion
          ? undefined
          : "vx-fade-in var(--vx-motion-duration-base) var(--vx-motion-ease-enter)",
      },
      tableHeaderRowStyle: {
        display: "flex",
        flexDirection: "row",
        backgroundColor: TonalFillResolver.resolve(schemeTokens),
        padding: tokens.spacing["2"] ?? 8,
        gap: tokens.spacing["3"] ?? 12,
      },
      tableHeaderTextStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        color: schemeTokens.foreground,
      },
      tableDataRowStyle: {
        display: "flex",
        flexDirection: "row",
        padding: tokens.spacing["2"] ?? 8,
        gap: tokens.spacing["3"] ?? 12,
        borderWidth: 0,
        borderTopWidth: BorderStyleResolver.resolveWidth(tokens),
        borderStyle: "solid",
        borderTopColor: schemeTokens.borderSubtle,
      },
      tableCategoryTextStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foreground,
      },
      tableValueTextStyle: {
        fontFamily: monoFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foreground,
      },
      chartBodyRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "flex-start",
        gap: axisGap,
        width: explicitWidth === undefined ? undefined : explicitWidth + axisRoom,
        maxWidth: "100%",
      },
      plotColumnStyle: {
        display: "grid",
        // The drawing is as wide as its column was measured, so it must not hold the column open.
        gridTemplateColumns: "minmax(0, 1fr)",
        flex: 1,
        minWidth: 0,
        gap: tokens.spacing["1"] ?? 4,
      },
      yAxisStyle: {
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-end",
        minWidth: chartSuiteDefaults.yAxisMinWidth,
        flexShrink: 0,
      },
      yTickBaseStyle: {
        ...MicroTextStyleResolver.resolve(tokens),
        fontFamily: monoFontFamily,
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foregroundMuted,
        whiteSpace: "nowrap",
      },
      measuredStageWrapStyle: { width: "100%", minWidth: 0 },
      xAxisStyle: { display: "flex", flexDirection: "row", width: state.effectiveWidth },
      xTickStyle: {
        ...MicroTextStyleResolver.resolve(tokens),
        flexShrink: 0,
        fontFamily: uiFontFamily,
        fontVariantNumeric: config.typography.tabularNumerals ? "tabular-nums" : undefined,
        color: schemeTokens.foregroundMuted,
        overflowWrap: "anywhere",
      },
      legendContainerStyle: {
        display: "flex",
        flexDirection: "row",
        flexWrap: "wrap",
        gap: tokens.spacing["2"] ?? 8,
      },
      legendTextStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foreground,
      },
    };
  }

  resolve(input: ChartSuiteStyleInput): ChartSuiteStyles {
    return ChartSuiteStyleResolver.resolve(input);
  }
}
