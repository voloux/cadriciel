import { BaseStyleResolver } from "@voloux/ui/core";

import { FontWeightStyleResolver, SurfaceEffectsResolver } from "../../../shared/index.js";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { PricingTierCardStyleInput } from "../types/pricing_tier_card_style_input.js";
import type { PricingTierCardStyles } from "../types/pricing_tier_card_styles.js";

export class PricingTierCardStyleResolver extends BaseStyleResolver<
  PricingTierCardStyleInput,
  PricingTierCardStyles
> {
  static readonly instance = new PricingTierCardStyleResolver();

  resolve(input: PricingTierCardStyleInput): PricingTierCardStyles {
    const { config, tokens, scheme, recommended, ctaHovered, ctaFocused, reducedMotion } = input;
    const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
    const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
    const semibold = FontWeightStyleResolver.resolve(config.typography.weights.semibold);
    const bold = FontWeightStyleResolver.resolve(config.typography.weights.bold);
    const space1 = tokens.spacing["1"] ?? 4;
    const space2 = tokens.spacing["2"] ?? 8;
    const space3 = tokens.spacing["3"] ?? 12;
    const space4 = tokens.spacing["4"] ?? 16;
    const space5 = tokens.spacing["5"] ?? 20;
    const focusRingShadow = SurfaceEffectsResolver.resolveFocusRingShadow(
      config.interaction.focusRing,
      schemeTokens,
    );

    let ctaBorderColor = schemeTokens.borderSubtle;
    let ctaBackgroundColor = "transparent";
    if (recommended) {
      ctaBorderColor = schemeTokens.ramps.brand.step9;
      ctaBackgroundColor = ctaHovered
        ? schemeTokens.ramps.brand.step10
        : schemeTokens.ramps.brand.step9;
    } else if (ctaHovered) {
      ctaBorderColor = schemeTokens.borderStrong;
      ctaBackgroundColor = schemeTokens.ramps.neutral.step3;
    }

    const includedCheckColor = recommended
      ? schemeTokens.ramps.brand.step11
      : schemeTokens.foreground;

    const resolveFeatureRowStyle = (included: boolean): PrimitiveStyle => ({
      display: "flex",
      flexDirection: "row",
      alignItems: "center",
      gap: space2,
      opacity: included ? 1 : 0.55,
    });

    const resolveFeatureIconColor = (included: boolean): string =>
      included ? includedCheckColor : schemeTokens.foregroundMuted;

    const resolveFeatureTextStyle = (included: boolean): PrimitiveStyle => ({
      fontFamily: sansFont,
      fontSize: tokens.typography.sm.fontSize,
      color: included ? schemeTokens.foreground : schemeTokens.foregroundMuted,
    });

    return {
      cardStyle: {
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: space4,
        padding: space5,
        borderColor: recommended ? schemeTokens.ramps.brand.step8 : schemeTokens.borderSubtle,
      },
      topColumnStyle: { display: "flex", flexDirection: "column", gap: space3 },
      headerRowStyle: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: space2,
      },
      tierNameTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.lg.fontSize,
        fontWeight: semibold,
        color: schemeTokens.foreground,
      },
      badgeBoxStyle: {
        paddingInline: space2,
        paddingBlock: 2,
        borderRadius: tokens.radii.full,
        backgroundColor: schemeTokens.ramps.brand.step3,
        animation: reducedMotion
          ? undefined
          : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
      },
      badgeTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.xs.fontSize,
        fontWeight: semibold,
        color: schemeTokens.ramps.brand.step11,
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
      dividerStyle: { height: 1, width: "100%", backgroundColor: schemeTokens.borderSubtle },
      featuresListStyle: {
        listStyle: "none",
        margin: 0,
        padding: 0,
        display: "flex",
        flexDirection: "column",
        gap: space2,
      },
      ctaMotionStyle: { display: "flex", width: "100%" },
      ctaButtonStyle: {
        display: "flex",
        width: "100%",
        height: tokens.controlHeights.md,
        alignItems: "center",
        justifyContent: "center",
        paddingInline: space4,
        borderRadius: tokens.radii.md,
        borderWidth: 1,
        borderStyle: "solid",
        borderColor: ctaBorderColor,
        backgroundColor: ctaBackgroundColor,
        outlineStyle: "none",
        boxShadow: ctaFocused ? focusRingShadow : undefined,
        cursor: "pointer",
        transition: reducedMotion
          ? undefined
          : "background-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard), border-color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
      },
      ctaTextStyle: {
        fontFamily: sansFont,
        fontSize: tokens.typography.sm.fontSize,
        fontWeight: semibold,
        color: recommended ? schemeTokens.ramps.brand.onSolid : schemeTokens.foreground,
      },
      resolveFeatureRowStyle,
      resolveFeatureIconColor,
      resolveFeatureTextStyle,
    };
  }
}
