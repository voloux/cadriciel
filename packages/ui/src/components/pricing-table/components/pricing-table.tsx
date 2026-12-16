import { useCallback, useRef, useState } from "react";

import {
  MotionView,
  useAnimatedNumber,
  usePressMotion,
  useReducedMotion,
  useSlidingIndicator,
} from "@voloux/ui/motion";
import { Box, Icon, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { SurfaceFrame, useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { useFocusVisibleModality } from "../../../hooks/use-focus-visible-modality.js";
import { focusDomElement } from "../../../utils/focus-dom-element.js";
import { resolveFocusRingShadow } from "../../../utils/resolve-focus-ring-shadow.js";
import { resolveFontWeight } from "../../button/styles/resolve-font-weight.js";
import { formatTierPrice } from "../utils/format-tier-price.js";

import type { ReactElement } from "react";

import type { PricingBillingCycle } from "../types/pricing-billing-cycle.js";
import type { PricingTableProps } from "../types/pricing-table-props.js";
import type { PricingTier } from "../types/pricing-tier.js";

interface PricingTierCardProps {
  readonly tier: PricingTier;
  readonly activeCycle: PricingBillingCycle;
  readonly currency: string;
  readonly locale: string;
  readonly reducedMotion: boolean;
  readonly testId: string | undefined;
  readonly onSelectTier: ((tier: PricingTier, cycle: PricingBillingCycle) => void) | undefined;
}

function PricingTierCard(props: PricingTierCardProps): ReactElement {
  const { tier, activeCycle, currency, locale, reducedMotion, testId, onSelectTier } = props;
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");

  const recommended = tier.recommended === true;
  const [ctaHovered, setCtaHovered] = useState<boolean>(false);
  const [ctaPressed, setCtaPressed] = useState<boolean>(false);
  const [ctaFocused, setCtaFocused] = useState<boolean>(false);
  const focusModality = useFocusVisibleModality(config.interaction.focusRing.visibility);
  const focusRingShadow = resolveFocusRingShadow(config.interaction.focusRing, schemeTokens);
  const ctaMotion = usePressMotion({
    pressed: ctaPressed,
    hovered: ctaHovered,
    disabled: false,
    pressScale: config.interaction.press.scale,
    pressOpacity: config.interaction.press.opacity,
    hoverLift: config.interaction.hover.lift,
    reducedMotion,
  });
  const activePrice = activeCycle === "annual" ? tier.annualPrice : tier.monthlyPrice;
  const animatedPrice = useAnimatedNumber(activePrice, {
    durationMs: 280,
    disabled: reducedMotion,
  });
  const exactFormattedPrice = formatTierPrice(activePrice, currency, locale);
  // Only the in-between frames are rounded; once settled the exact (possibly fractional) price
  // is shown, otherwise a 9.99 tier would display as "$10" forever.
  const isMorphingPrice = animatedPrice !== activePrice;
  const formattedPrice = isMorphingPrice
    ? formatTierPrice(Math.round(animatedPrice), currency, locale)
    : exactFormattedPrice;
  const periodSuffix = activeCycle === "annual" ? "/yr" : "/mo";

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

  return (
    <SurfaceFrame
      emphasis="outline"
      radius={tokens.radii.lg}
      style={{
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: tokens.spacing["4"] ?? 16,
        padding: tokens.spacing["5"] ?? 20,
        borderColor: recommended ? schemeTokens.ramps.brand.step8 : schemeTokens.borderSubtle,
      }}
      ariaLabel={tier.name}
      role="group"
      testID={testId !== undefined ? `${testId}-tier-${tier.id}` : undefined}
      tier={recommended ? "raised" : "base"}
      tone={recommended ? "brand" : "neutral"}
    >
      <Box style={{ display: "flex", flexDirection: "column", gap: tokens.spacing["3"] ?? 12 }}>
        <Box
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: tokens.spacing["2"] ?? 8,
          }}
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily: sansFont,
              fontSize: tokens.typography.lg.fontSize,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              color: schemeTokens.foreground,
            }}
          >
            {tier.name}
          </TextPrimitive>
          {recommended || (tier.badge !== undefined && tier.badge.length > 0) ? (
            <Box
              style={{
                paddingInline: tokens.spacing["2"] ?? 8,
                paddingBlock: 2,
                borderRadius: tokens.radii.full,
                backgroundColor: schemeTokens.ramps.brand.step3,
                animation: reducedMotion
                  ? undefined
                  : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
              }}
            >
              <TextPrimitive
                as="span"
                style={{
                  fontFamily: sansFont,
                  fontSize: tokens.typography.xs.fontSize,
                  fontWeight: resolveFontWeight(config.typography.weights.semibold),
                  color: schemeTokens.ramps.brand.step11,
                }}
              >
                {tier.badge ?? "Recommended"}
              </TextPrimitive>
            </Box>
          ) : null}
        </Box>

        {tier.description !== undefined && tier.description.length > 0 ? (
          <TextPrimitive
            as="p"
            style={{
              margin: 0,
              fontFamily: sansFont,
              fontSize: tokens.typography.xs.fontSize,
              color: schemeTokens.foregroundMuted,
            }}
          >
            {tier.description}
          </TextPrimitive>
        ) : null}

        <Box
          style={{
            position: "relative",
            display: "flex",
            flexDirection: "row",
            alignItems: "baseline",
            gap: tokens.spacing["1"] ?? 4,
          }}
          testId={testId !== undefined ? `${testId}-price-${tier.id}` : undefined}
        >
          <Box ariaHidden={isMorphingPrice ? true : undefined} style={{ display: "inline-flex" }}>
            <TextPrimitive
              as="span"
              style={{
                fontFamily: sansFont,
                fontSize: tokens.typography.displayMd.fontSize,
                lineHeight: `${String(tokens.typography.displayMd.lineHeight)}px`,
                letterSpacing: `${String(tokens.typography.displayMd.letterSpacing)}em`,
                fontWeight: resolveFontWeight(config.typography.weights.bold),
                color: schemeTokens.foreground,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              {formattedPrice}
            </TextPrimitive>
          </Box>
          {isMorphingPrice ? (
            <Box
              style={{
                position: "absolute",
                width: 1,
                height: 1,
                overflow: "hidden",
                opacity: 0,
                pointerEvents: "none",
              }}
            >
              <TextPrimitive as="span">{exactFormattedPrice}</TextPrimitive>
            </Box>
          ) : null}
          <TextPrimitive
            as="span"
            style={{
              fontFamily: sansFont,
              fontSize: tokens.typography.xs.fontSize,
              color: schemeTokens.foregroundMuted,
            }}
          >
            {periodSuffix}
          </TextPrimitive>
        </Box>

        <Box
          ariaHidden
          style={{ height: 1, width: "100%", backgroundColor: schemeTokens.borderSubtle }}
        />

        <Box
          as="ul"
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "flex",
            flexDirection: "column",
            gap: tokens.spacing["2"] ?? 8,
          }}
        >
          {tier.features.map((feature) => {
            const label = typeof feature === "string" ? feature : feature.label;
            const included = typeof feature === "string" ? true : feature.included !== false;
            const includedCheckColor = recommended
              ? schemeTokens.ramps.brand.step11
              : schemeTokens.foreground;

            return (
              <Box
                key={label}
                as="li"
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: tokens.spacing["2"] ?? 8,
                  opacity: included ? 1 : 0.55,
                }}
              >
                <Icon
                  color={included ? includedCheckColor : schemeTokens.foregroundMuted}
                  name={included ? "check-lg" : "dash-lg"}
                  size={14}
                />
                {included ? null : (
                  <Box
                    style={{
                      position: "absolute",
                      width: 1,
                      height: 1,
                      overflow: "hidden",
                      opacity: 0,
                      pointerEvents: "none",
                    }}
                  >
                    <TextPrimitive as="span">Not included:</TextPrimitive>
                  </Box>
                )}
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: sansFont,
                    fontSize: tokens.typography.sm.fontSize,
                    color: included ? schemeTokens.foreground : schemeTokens.foregroundMuted,
                  }}
                >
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
        style={{ display: "flex", width: "100%" }}
        tier="micro"
        translateY={ctaMotion.translateY}
      >
        <PressablePrimitive
          onBlur={() => {
            setCtaFocused(false);
          }}
          onFocus={() => {
            setCtaFocused(focusModality.shouldShowFocusRing());
          }}
          onHoverIn={() => {
            setCtaHovered(true);
          }}
          onHoverOut={() => {
            setCtaHovered(false);
            setCtaPressed(false);
          }}
          onPress={() => {
            onSelectTier?.(tier, activeCycle);
          }}
          onPressIn={() => {
            setCtaPressed(true);
          }}
          onPressOut={() => {
            setCtaPressed(false);
          }}
          style={{
            display: "flex",
            width: "100%",
            height: tokens.controlHeights.md,
            alignItems: "center",
            justifyContent: "center",
            paddingInline: tokens.spacing["4"] ?? 16,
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
          }}
          testId={testId !== undefined ? `${testId}-cta-${tier.id}` : undefined}
          type="button"
        >
          <TextPrimitive
            as="span"
            style={{
              fontFamily: sansFont,
              fontSize: tokens.typography.sm.fontSize,
              fontWeight: resolveFontWeight(config.typography.weights.semibold),
              color: recommended ? schemeTokens.ramps.brand.onSolid : schemeTokens.foreground,
            }}
          >
            {tier.ctaLabel ?? `Choose ${tier.name}`}
          </TextPrimitive>
        </PressablePrimitive>
      </MotionView>
    </SurfaceFrame>
  );
}

export function PricingTable(props: PricingTableProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const schemeTokens = scheme === "dark" ? tokens.dark : tokens.light;
  const sansFont = config.typography.fontFamily[config.typography.roles.ui].join(", ");
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [internalCycle, setInternalCycle] = useState<PricingBillingCycle>(
    props.defaultBillingCycle ?? "monthly",
  );
  const cycleGroupRef = useRef<unknown>(null);
  const cycleRefs = useRef<Record<PricingBillingCycle, unknown>>({ monthly: null, annual: null });
  const [activeCycleElement, setActiveCycleElement] = useState<unknown>(null);
  const activeCycle = props.billingCycle ?? internalCycle;
  const cycleIndicator = useSlidingIndicator({
    containerRef: cycleGroupRef,
    activeElement: activeCycleElement,
    reducedMotion,
  });
  const currency = props.currency ?? "USD";
  const locale = props.locale ?? "en-US";

  const handleToggleCycle = useCallback(
    (nextCycle: PricingBillingCycle): void => {
      if (props.billingCycle === undefined) {
        setInternalCycle(nextCycle);
      }
      setActiveCycleElement(cycleRefs.current[nextCycle]);
      props.onBillingCycleChange?.(nextCycle);
    },
    [props],
  );

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Pricing tiers"}
      id={props.id}
      role="region"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: tokens.spacing["5"] ?? 20,
        width: "100%",
        boxSizing: "border-box",
        ...props.style,
      }}
      testId={props.testId}
    >
      <Box
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: tokens.spacing["3"] ?? 12,
        }}
      >
        <Box
          ariaLabel="Billing cycle"
          ref={cycleGroupRef}
          role="radiogroup"
          style={{
            position: "relative",
            display: "inline-flex",
            flexDirection: "row",
            alignItems: "center",
            padding: 4,
            borderRadius: tokens.radii.full,
            backgroundColor: schemeTokens.ramps.neutral.step3,
            gap: 4,
          }}
        >
          <Box
            ariaHidden
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              borderRadius: tokens.radii.full,
              backgroundColor: schemeTokens.ramps.brand.step9,
              pointerEvents: "none",
              zIndex: 0,
              opacity: cycleIndicator.ready ? 1 : 0,
              transform: cycleIndicator.indicatorStyle.transform,
              width: cycleIndicator.indicatorStyle.width,
              height: cycleIndicator.indicatorStyle.height,
              transition: cycleIndicator.indicatorStyle.transition,
            }}
          />
          {(["monthly", "annual"] as const).map((cycle) => {
            const selected = activeCycle === cycle;
            return (
              <PressablePrimitive
                key={cycle}
                ariaChecked={selected}
                onKeyDown={(event) => {
                  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                    event.preventDefault();
                    const nextCycle: PricingBillingCycle =
                      cycle === "monthly" ? "annual" : "monthly";
                    handleToggleCycle(nextCycle);
                    focusDomElement(cycleRefs.current[nextCycle]);
                  }
                }}
                onPress={() => {
                  handleToggleCycle(cycle);
                }}
                ref={(node) => {
                  cycleRefs.current[cycle] = node;
                  if (selected && node !== null && node !== activeCycleElement) {
                    setActiveCycleElement(node);
                  }
                }}
                role="radio"
                style={{
                  position: "relative",
                  zIndex: 1,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: tokens.spacing["1"] ?? 4,
                  paddingInline: tokens.spacing["3"] ?? 12,
                  paddingBlock: tokens.spacing["1"] ?? 4,
                  borderRadius: tokens.radii.full,
                  borderWidth: 0,
                  backgroundColor:
                    selected && !cycleIndicator.ready
                      ? schemeTokens.ramps.brand.step9
                      : "transparent",
                  cursor: "pointer",
                  transition: reducedMotion
                    ? undefined
                    : "color var(--vx-motion-duration-fast) var(--vx-motion-ease-standard)",
                }}
                testId={props.testId !== undefined ? `${props.testId}-cycle-${cycle}` : undefined}
                type="button"
              >
                <TextPrimitive
                  as="span"
                  style={{
                    fontFamily: sansFont,
                    fontSize: tokens.typography.xs.fontSize,
                    fontWeight: resolveFontWeight(config.typography.weights.semibold),
                    color: selected
                      ? schemeTokens.ramps.brand.onSolid
                      : schemeTokens.foregroundMuted,
                  }}
                >
                  {cycle === "monthly" ? "Monthly" : "Annual"}
                </TextPrimitive>
                {cycle === "annual" &&
                props.annualSavingsLabel !== undefined &&
                props.annualSavingsLabel.length > 0 ? (
                  <Box
                    key={`savings-${activeCycle}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      animation: reducedMotion
                        ? undefined
                        : "vx-bump var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
                    }}
                  >
                    <TextPrimitive
                      as="span"
                      style={{
                        fontFamily: sansFont,
                        fontSize: tokens.typography.xs.fontSize,
                        fontWeight: resolveFontWeight(config.typography.weights.semibold),
                        color: selected
                          ? schemeTokens.ramps.brand.onSolid
                          : schemeTokens.ramps.success.step11,
                      }}
                    >
                      {props.annualSavingsLabel}
                    </TextPrimitive>
                  </Box>
                ) : null}
              </PressablePrimitive>
            );
          })}
        </Box>
      </Box>

      <Box
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: tokens.spacing["4"] ?? 16,
          width: "100%",
        }}
      >
        {props.tiers.map((tier) => (
          <PricingTierCard
            activeCycle={activeCycle}
            currency={currency}
            key={tier.id}
            locale={locale}
            onSelectTier={props.onSelectTier}
            reducedMotion={reducedMotion}
            testId={props.testId}
            tier={tier}
          />
        ))}
      </Box>
    </Box>
  );
}
