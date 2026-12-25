import { BaseStyleResolver } from "@voloux/ui/core";
import { TokenCompilerController } from "@voloux/ui/tokens";

import {
  ButtonRadiusResolver,
  FontWeightStyleResolver,
  SegmentedStyleResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { PricingTableStyleInput } from "../types/pricing_table_style_input.js";
import type { PricingTableStyles } from "../types/pricing_table_styles.js";

export class PricingTableStyleResolver extends BaseStyleResolver<
  PricingTableStyleInput,
  PricingTableStyles
> {
  static readonly instance = new PricingTableStyleResolver();

  resolve(input: PricingTableStyleInput): PricingTableStyles {
    const { config, tokens, scheme, reducedMotion, style } = input;
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    const semibold = FontWeightStyleResolver.resolve(config.typography.weights.semibold);
    const space1 = tokens.spacing["1"] ?? 4;
    const space3 = tokens.spacing["3"] ?? 12;
    const space4 = tokens.spacing["4"] ?? 16;
    const space5 = tokens.spacing["5"] ?? 20;

    const cycleTrackRadius = ButtonRadiusResolver.resolve(tokens, "lg");
    const cycleSegmentRadius = TokenCompilerController.computeConcentricRadius(
      cycleTrackRadius,
      space1,
      config.geometry.concentricRadius,
      config.geometry.concentricRadiusFloor,
    );

    const inactiveCycleColor = SegmentedStyleResolver.resolveInactiveColor(
      config.color.contrast,
      schemeTokens,
    );

    const resolveCycleButtonStyle = (
      selected: boolean,
      indicatorReady: boolean,
    ): PrimitiveStyle => ({
      position: "relative",
      zIndex: 1,
      display: "inline-flex",
      alignItems: "center",
      gap: space1,
      paddingInline: space3,
      paddingBlock: space1,
      borderRadius: cycleSegmentRadius,
      borderWidth: 0,
      backgroundColor: selected && !indicatorReady ? schemeTokens.ramps.brand.step9 : "transparent",
      cursor: "pointer",
      transition: reducedMotion
        ? undefined
        : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
    });

    const resolveCycleLabelStyle = (selected: boolean): PrimitiveStyle => ({
      fontFamily: sansFont,
      fontSize: tokens.typography.xs.fontSize,
      fontWeight: semibold,
      color: selected ? schemeTokens.ramps.brand.onSolid : inactiveCycleColor,
      ...UiLabelStyleResolver.resolve(tokens.config),
    });

    const resolveSavingsTextStyle = (selected: boolean): PrimitiveStyle => ({
      fontFamily: sansFont,
      fontSize: tokens.typography.xs.fontSize,
      fontWeight: semibold,
      color: selected ? schemeTokens.ramps.brand.onSolid : schemeTokens.ramps.success.step11,
      ...UiLabelStyleResolver.resolveBadge(tokens.config),
    });

    return {
      rootStyle: {
        display: "flex",
        flexDirection: "column",
        gap: space5,
        width: "100%",
        boxSizing: "border-box",
        ...style,
      },
      toggleRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: space3,
      },
      cycleGroupStyle: {
        position: "relative",
        display: "inline-flex",
        flexDirection: "row",
        alignItems: "center",
        padding: space1,
        borderRadius: cycleTrackRadius,
        backgroundColor: SegmentedStyleResolver.resolveTrackColor(schemeTokens),
        gap: tokens.spacing["1"] ?? 4,
      },
      cycleIndicatorBaseStyle: {
        position: "absolute",
        top: 0,
        left: 0,
        borderRadius: cycleSegmentRadius,
        backgroundColor: schemeTokens.ramps.brand.step9,
        pointerEvents: "none",
        zIndex: 0,
      },
      savingsBumpStyle: {
        display: "inline-flex",
        alignItems: "center",
        animation: reducedMotion
          ? undefined
          : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
      },
      gridStyle: {
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 240px), 1fr))",
        gap: space4,
        width: "100%",
      },
      resolveCycleButtonStyle,
      resolveCycleLabelStyle,
      resolveSavingsTextStyle,
    };
  }
}
