import { BaseStyleResolver } from "@voloux/ui/core";
import { TextScaleResolver, TonalFillResolver } from "@voloux/ui/tokens";

import {
  BorderStyleResolver,
  FirstLineStyleResolver,
  FontWeightStyleResolver,
  HeadingTextStyleResolver,
  PillRadiusResolver,
  UiLabelStyleResolver,
} from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { PricingTierCardStyleInput } from "../types/pricing_tier_card_style_input.js";
import type { PricingTierCardStyles } from "../types/pricing_tier_card_styles.js";

export class PricingTierCardStyleResolver extends BaseStyleResolver<
  PricingTierCardStyleInput,
  PricingTierCardStyles
> {
  static readonly instance = new PricingTierCardStyleResolver();

  resolve(input: PricingTierCardStyleInput): PricingTierCardStyles {
    const { config, tokens, scheme, recommended, reducedMotion } = input;
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    const semibold = FontWeightStyleResolver.resolve(config.typography.weights.semibold);
    const bold = FontWeightStyleResolver.resolve(config.typography.weights.bold);
    const space1 = tokens.spacing["1"] ?? 4;
    const space2 = tokens.spacing["2"] ?? 8;
    const space3 = tokens.spacing["3"] ?? 12;
    const space4 = tokens.spacing["4"] ?? 16;
    const space5 = tokens.spacing["5"] ?? 20;

    const includedCheckColor = recommended
      ? schemeTokens.ramps.brand.step11
      : schemeTokens.foreground;

    const featureRowStyle: PrimitiveStyle = {
      display: "flex",
      flexDirection: "row",
      alignItems: "flex-start",
      gap: space2,
    };
    const featureIconSize = TextScaleResolver.resolve(tokens, 14);

    const resolveFeatureIconColor = (included: boolean): string =>
      included ? includedCheckColor : schemeTokens.foregroundMuted;

    const resolveFeatureTextStyle = (included: boolean): PrimitiveStyle => ({
      fontFamily: sansFont,
      fontSize: tokens.typography.sm.fontSize,
      lineHeight: `${String(tokens.typography.sm.lineHeight)}px`,
      color: included ? schemeTokens.foreground : schemeTokens.foregroundMuted,
    });

    return {
      cardStyle: {
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: space4,
        padding: space5,
        borderColor: recommended
          ? schemeTokens.ramps.brand.step8
          : BorderStyleResolver.resolveColor(tokens, schemeTokens, schemeTokens.borderSubtle),
      },
      topColumnStyle: { display: "flex", flexDirection: "column", gap: space3 },
      headerRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        flexWrap: "wrap",
        gap: space2,
      },
      tierNameTextStyle: {
        ...HeadingTextStyleResolver.resolve(config, tokens.typography.lg),
        fontWeight: semibold,
        color: schemeTokens.foreground,
      },
      badgeBoxStyle: {
        display: "flex",
        paddingInline: space2,
        paddingBlock: tokens.spacing["1"] ?? 4,
        borderRadius: PillRadiusResolver.resolveBadge(tokens),
        backgroundColor: TonalFillResolver.resolve(schemeTokens, "subtle", "brand"),
        animation: reducedMotion
          ? undefined
          : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
      },
      badgeTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        lineHeight: `${String(tokens.typography.xs.lineHeight)}px`,
        fontWeight: semibold,
        color: schemeTokens.ramps.brand.step11,
        whiteSpace: "nowrap",
        ...UiLabelStyleResolver.resolveBadge(config),
      },
      descriptionTextStyle: {
        margin: 0,
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
      },
      priceRowStyle: {
        position: "relative",
        display: "flex",
        flexDirection: "row",
        alignItems: "baseline",
        gap: space1,
      },
      priceInlineStyle: { display: "inline-flex" },
      priceTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.displayMd.fontSize,
        lineHeight: `${String(tokens.typography.displayMd.lineHeight)}px`,
        letterSpacing: `${String(tokens.typography.displayMd.letterSpacing)}em`,
        fontWeight: bold,
        color: schemeTokens.foreground,
        fontVariantNumeric: "tabular-nums",
      },
      srOnlyStyle: {
        position: "absolute",
        width: 1,
        height: 1,
        overflow: "hidden",
        opacity: 0,
        pointerEvents: "none",
      },
      periodSuffixTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        color: schemeTokens.foregroundMuted,
      },
      dividerStyle: {
        height: BorderStyleResolver.resolveWidth(tokens),
        width: "100%",
        backgroundColor: schemeTokens.borderSubtle,
      },
      featuresListStyle: {
        listStyle: "none",
        margin: 0,
        padding: 0,
        display: "flex",
        flexDirection: "column",
        gap: space2,
      },
      featureRowStyle,
      featureIconSize,
      featureIconStyle: {
        flexShrink: 0,
        ...FirstLineStyleResolver.resolveShape(tokens.typography.sm.lineHeight, featureIconSize),
      },
      resolveFeatureIconColor,
      resolveFeatureTextStyle,
    };
  }
}
