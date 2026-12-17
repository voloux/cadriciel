import { useMvcController } from "@voloux/ui/core";
import { MotionView, useAnimatedNumber, usePressMotion } from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality/index.js";
import { PricingTierCardController } from "../controllers/pricing_tier_card_controller.js";
import { PricingTierCardStyleResolver } from "../styles/pricing_tier_card_style_resolver.js";

import type { ReactElement } from "react";

import type { PricingTierCardProps } from "../types/pricing_tier_card_props.js";
import type { PricingTierCardState } from "../types/pricing_tier_card_state.js";

export function PricingTierCard(props: PricingTierCardProps): ReactElement {
  const { tier, activeCycle, currency, locale, reducedMotion, testId, onSelectTier } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);

  const [state, controller] = useMvcController<PricingTierCardState, PricingTierCardController>(
    () => PricingTierCardController.create(),
  );

  const recommended = tier.recommended === true;
  const ctaMotion = usePressMotion({
    pressed: state.ctaPressed,
    hovered: state.ctaHovered,
    disabled: false,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });
  const activePrice = controller.resolveActivePrice(tier, activeCycle);
  const animatedPrice = useAnimatedNumber(activePrice, {
    durationMs: 280,
    disabled: reducedMotion,
  });
  const { exactFormattedPrice, formattedPrice, isMorphingPrice } = controller.formatDisplayPrices(
    activePrice,
    animatedPrice,
    currency,
    locale,
  );
  const periodSuffix = controller.resolvePeriodSuffix(activeCycle);

  const styles = PricingTierCardStyleResolver.instance.resolve({
    config,
    tokens,
    scheme,
    recommended,
    ctaHovered: state.ctaHovered,
    ctaFocused: state.ctaFocused,
    reducedMotion,
  });

  return (
    <SurfaceFrame
      ariaLabel={tier.name}
      emphasis="outline"
      radius={tokens.radii.lg}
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
          {tier.features.map((feature) => {
            const label = typeof feature === "string" ? feature : feature.label;
            const included = typeof feature === "string" ? true : feature.included !== false;

            return (
              <Box key={label} as="li" style={styles.resolveFeatureRowStyle(included)}>
                <Icon
                  color={styles.resolveFeatureIconColor(included)}
                  name={included ? "check-lg" : "dash-lg"}
                  size={14}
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

      <MotionView
        opacity={ctaMotion.opacity}
        scale={ctaMotion.scale}
        style={styles.ctaMotionStyle}
        tier="micro"
        translateY={ctaMotion.translateY}
      >
        <PressablePrimitive
          onBlur={() => {
            controller.setCtaFocused(false);
          }}
          onFocus={() => {
            controller.setCtaFocused(focusModality.shouldShowFocusRing());
          }}
          onHoverIn={() => {
            controller.setCtaHovered(true);
          }}
          onHoverOut={() => {
            controller.setCtaHovered(false);
          }}
          onPress={() => {
            onSelectTier?.(tier, activeCycle);
          }}
          onPressIn={() => {
            controller.setCtaPressed(true);
          }}
          onPressOut={() => {
            controller.setCtaPressed(false);
          }}
          style={styles.ctaButtonStyle}
          testId={testId !== undefined ? `${testId}-cta-${tier.id}` : undefined}
          type="button"
        >
          <TextPrimitive as="span" style={styles.ctaTextStyle}>
            {tier.ctaLabel ?? `Choose ${tier.name}`}
          </TextPrimitive>
        </PressablePrimitive>
      </MotionView>
    </SurfaceFrame>
  );
}
