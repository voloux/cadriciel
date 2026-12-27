import { useAnimatedNumber } from "@voloux/ui/motion";
import { Box, Icon, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { ComponentTokenOverrideResolver, getUniqueKeys } from "../../../shared/index.js";
import { Button } from "../../button/index.js";
import { PricingTierCardController } from "../controllers/pricing_tier_card_controller.js";
import { PricingTierCardStyleResolver } from "../styles/pricing_tier_card_style_resolver.js";

import type { ReactElement } from "react";

import type { PricingTierCardProps } from "../types/pricing_tier_card_props.js";

export function PricingTierCard(props: PricingTierCardProps): ReactElement {
  const { tier, activeCycle, currency, locale, reducedMotion, testId, onSelectTier } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();

  const recommended = tier.recommended === true;
  const activePrice = PricingTierCardController.resolveActivePrice(tier, activeCycle);
  const animatedPrice = useAnimatedNumber(activePrice, {
    durationMs: 280,
    disabled: reducedMotion,
  });
  const { exactFormattedPrice, formattedPrice, isMorphingPrice } =
    PricingTierCardController.formatDisplayPrices(activePrice, animatedPrice, currency, locale);
  const periodSuffix = PricingTierCardController.resolvePeriodSuffix(activeCycle);
  const featureKeys = getUniqueKeys(
    tier.features.map((feature) => (typeof feature === "string" ? feature : feature.label)),
  );

  const styles = PricingTierCardStyleResolver.instance.resolve({
    config,
    tokens,
    scheme,
    recommended,
    reducedMotion,
  });

  return (
    <SurfaceFrame
      ariaLabel={tier.name}
      emphasis="outline"
      radius={ComponentTokenOverrideResolver.resolvePartRadius(tokens, "cardRadius", "lg")}
      role="group"
      style={styles.cardStyle}
      testID={testId !== undefined ? `${testId}-tier-${tier.id}` : undefined}
      tier={recommended ? "raised" : "base"}
      tone={recommended ? "brand" : "neutral"}
    >
      <Box style={styles.topColumnStyle}>
        <Box style={styles.headerRowStyle}>
          <TextPrimitive as="span" style={styles.tierNameTextStyle}>
            {tier.name}
          </TextPrimitive>
          {recommended || (tier.badge !== undefined && tier.badge.length > 0) ? (
            <Box style={styles.badgeBoxStyle}>
              <TextPrimitive as="span" style={styles.badgeTextStyle}>
                {tier.badge ?? "Recommended"}
              </TextPrimitive>
            </Box>
          ) : null}
        </Box>

        {tier.description !== undefined && tier.description.length > 0 ? (
          <TextPrimitive as="p" style={styles.descriptionTextStyle}>
            {tier.description}
          </TextPrimitive>
        ) : null}

        <Box
          style={styles.priceRowStyle}
          testId={testId !== undefined ? `${testId}-price-${tier.id}` : undefined}
        >
          <Box ariaHidden={isMorphingPrice ? true : undefined} style={styles.priceInlineStyle}>
            <TextPrimitive as="span" style={styles.priceTextStyle}>
              {formattedPrice}
            </TextPrimitive>
          </Box>
          {isMorphingPrice ? (
            <Box style={styles.srOnlyStyle}>
              <TextPrimitive as="span">{exactFormattedPrice}</TextPrimitive>
            </Box>
          ) : null}
          <TextPrimitive as="span" style={styles.periodSuffixTextStyle}>
            {periodSuffix}
          </TextPrimitive>
        </Box>

        <Box ariaHidden style={styles.dividerStyle} />

        <Box as="ul" style={styles.featuresListStyle}>
          {tier.features.map((feature, index) => {
            const label = typeof feature === "string" ? feature : feature.label;
            const included = typeof feature === "string" ? true : feature.included !== false;

            return (
              <Box key={featureKeys[index]} as="li" style={styles.featureRowStyle}>
                <Icon
                  color={styles.resolveFeatureIconColor(included)}
                  name={included ? "check-lg" : "dash-lg"}
                  size={styles.featureIconSize}
                  style={styles.featureIconStyle}
                />
                {included ? null : (
                  <Box style={styles.srOnlyStyle}>
                    <TextPrimitive as="span">Not included:</TextPrimitive>
                  </Box>
                )}
                <TextPrimitive as="span" style={styles.resolveFeatureTextStyle(included)}>
                  {label}
                </TextPrimitive>
              </Box>
            );
          })}
        </Box>
      </Box>

      <Button
        emphasis={recommended ? "solid" : "outline"}
        fullWidth
        onPress={() => {
          onSelectTier?.(tier, activeCycle);
        }}
        testId={testId !== undefined ? `${testId}-cta-${tier.id}` : undefined}
        tone={recommended ? "brand" : "neutral"}
      >
        {tier.ctaLabel ?? `Choose ${tier.name}`}
      </Button>
    </SurfaceFrame>
  );
}
