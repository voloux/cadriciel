import { BaseStyleResolver } from "@voloux/ui/core";
import { BackdropColorResolver } from "@voloux/ui/surface";
import { TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  FontWeightStyleResolver,
  HeadingTextStyleResolver,
  MicroTextStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";
import type { CompiledTokenSet } from "@voloux/ui/tokens";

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
  ): PrimitiveStyle {
    return {
      display: "inline-flex",
      flexDirection: "row",
      alignItems: "center",
      flexShrink: 1,
      gap: 6,
      paddingInline: 8,
      paddingBlock: 4,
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
      gap: 6,
      paddingInline: 8,
      paddingBlock: 4,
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
      width: state.type === "sparkline" && explicitWidth !== undefined ? explicitWidth : "100%",
      boxSizing: "border-box",
    };

    const brushStyle: PrimitiveStyle | undefined =
      state.brushRange !== null && state.categories.length > 0
        ? {
            position: "absolute",
            top: 0,
            bottom: 0,
            left: `${String((state.brushRange[0] / state.categories.length) * 100)}%`,
            width: `${String(((state.brushRange[1] - state.brushRange[0] + 1) / state.categories.length) * 100)}%`,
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
      sliceOverlayStyle: {
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: state.isRtl ? "row-reverse" : "row",
      },
      sliceButtonStyle: {
        flex: 1,
        height: "100%",
        backgroundColor: "transparent",
        borderWidth: 0,
        padding: 0,
        cursor: "pointer",
      },
      tooltipStyle: {
        position: "absolute",
        left: 0,
        top: 0,
        transform: `translate3d(${String(state.tooltipLeft)}px, ${String(state.tooltipTop)}px, 0) scale(${isTooltipVisible ? "1" : "0.96"})`,
        opacity: isTooltipVisible ? 1 : 0,
        transition: state.reducedMotion
          ? undefined
          : "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), opacity var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
        padding: tokens.spacing["2"] ?? 8,
        display: "flex",
        flexDirection: "column",
        gap: 4,
        pointerEvents: "none",
      },
      tooltipTitleStyle: {
        fontFamily: uiFontFamily,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: FontWeightStyleResolver.resolve(config.typography.weights.semibold),
        color: schemeTokens.foreground,
      },
      tooltipRowStyle: { display: "flex", flexDirection: "row", alignItems: "center", gap: 6 },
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
      chartBodyColumnStyle: { display: "flex", flexDirection: "column", gap: 4 },
      chartBodyRowStyle: { display: "flex", flexDirection: "row", alignItems: "stretch", gap: 6 },
      yAxisStyle: {
        position: "relative",
        height: state.height,
        minWidth: 32,
        textAlign: "end",
        flexShrink: 0,
      },
      yTickBaseStyle: {
        position: "absolute",
        insetInlineEnd: 0,
        transform: "translateY(-50%)",
        fontFamily: monoFontFamily,
        fontSize: MicroTextStyleResolver.resolveFontSize(tokens),
        fontVariantNumeric: "tabular-nums",
        color: schemeTokens.foregroundMuted,
        lineHeight: 1,
      },
      measuredStageWrapStyle: { flex: 1, minWidth: 0, width: "100%" },
      xAxisStyle: {
        display: "flex",
        flexDirection: state.isRtl ? "row-reverse" : "row",
        justifyContent: state.type === "bar" ? "space-around" : "space-between",
        width: state.effectiveWidth,
        marginInlineStart: state.yTicks.length > 0 ? 38 : 0,
        paddingInline: 24,
        boxSizing: "border-box",
      },
      xTickStyle: {
        flex: state.type === "bar" ? 1 : undefined,
        fontFamily: uiFontFamily,
        fontSize: MicroTextStyleResolver.resolveFontSize(tokens),
        fontVariantNumeric: config.typography.tabularNumerals ? "tabular-nums" : undefined,
        color: schemeTokens.foregroundMuted,
        textAlign: "center",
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
