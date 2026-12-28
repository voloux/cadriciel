import { useRef, useState } from "react";

import { useMvcController } from "@voloux/ui/core";
import { useVolouxMessages } from "@voloux/ui/i18n";
import { useReducedMotion, useSlidingIndicator } from "@voloux/ui/motion";
import { Box, PressablePrimitive, TextPrimitive } from "@voloux/ui/primitives";
import { useColorScheme, useVolouxConfig, useVolouxTokens } from "@voloux/ui/surface";

import { PricingTableController } from "../controllers/pricing_table_controller.js";
import { PricingTableStyleResolver } from "../styles/pricing_table_style_resolver.js";
import { PricingTierCard } from "./PricingTierCard.js";

import type { ReactElement } from "react";

import type { PricingBillingCycle } from "../types/pricing_billing_cycle.js";
import type { PricingTableProps } from "../types/pricing_table_props.js";
import type { PricingTableState } from "../types/pricing_table_state.js";

export function PricingTable(props: PricingTableProps): ReactElement {
  const config = useVolouxConfig();
  const tokens = useVolouxTokens();
  const scheme = useColorScheme();
  const { locale: i18nLocale } = useVolouxMessages();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = systemReducedMotion || config.motion.reducedMotion === "instant";

  const [, controller] = useMvcController<PricingTableState, PricingTableController>(
    () =>
      PricingTableController.create({
        billingCycle: props.billingCycle,
        defaultBillingCycle: props.defaultBillingCycle,
      }),
    (activeController) => {
      activeController.syncOptions({
        billingCycle: props.billingCycle,
        defaultBillingCycle: props.defaultBillingCycle,
      });
    },
  );

  const cycleGroupRef = useRef<unknown>(null);
  const cycleRefs = useRef<Record<PricingBillingCycle, unknown>>({ monthly: null, annual: null });
  const [activeCycleElement, setActiveCycleElement] = useState<unknown>(null);
  const activeCycle = controller.getActiveCycle();
  const cycleIndicator = useSlidingIndicator({
    containerRef: cycleGroupRef,
    activeElement: activeCycleElement,
    reducedMotion,
  });
  const currency = props.currency ?? "USD";
  const locale = props.locale ?? i18nLocale;

  const styles = PricingTableStyleResolver.instance.resolve({
    config,
    tokens,
    scheme,
    reducedMotion,
    style: props.style,
  });

  return (
    <Box
      ariaLabel={props.ariaLabel ?? "Pricing tiers"}
      id={props.id}
      role="region"
      style={styles.rootStyle}
      testId={props.testId}
    >
      <Box style={styles.toggleRowStyle}>
        <Box
          ariaLabel="Billing cycle"
          ref={cycleGroupRef}
          role="radiogroup"
          style={styles.cycleGroupStyle}
        >
          <Box
            ariaHidden
            style={{
              ...styles.cycleIndicatorBaseStyle,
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
                expandHitTarget
                onKeyDown={(event) => {
                  controller.handleCycleKeyDown(event, cycle, cycleRefs.current, {
                    onBillingCycleChange: props.onBillingCycleChange,
                    onActiveCycleElementChange: setActiveCycleElement,
                  });
                }}
                onPress={() => {
                  controller.selectCycle(cycle, {
                    onBillingCycleChange: props.onBillingCycleChange,
                    onActiveCycleElementChange: setActiveCycleElement,
                    cycleNode: cycleRefs.current[cycle],
                  });
                }}
                ref={(node) => {
                  cycleRefs.current[cycle] = node;
                  if (selected && node !== null && node !== activeCycleElement) {
                    setActiveCycleElement(node);
                  }
                }}
                role="radio"
                style={styles.resolveCycleButtonStyle(selected, cycleIndicator.ready)}
                testId={props.testId !== undefined ? `${props.testId}-cycle-${cycle}` : undefined}
                type="button"
              >
                <TextPrimitive as="span" style={styles.resolveCycleLabelStyle(selected)}>
                  {cycle === "monthly" ? "Monthly" : "Annual"}
                </TextPrimitive>
                {cycle === "annual" &&
                props.annualSavingsLabel !== undefined &&
                props.annualSavingsLabel.length > 0 ? (
                  <Box key={`savings-${activeCycle}`} style={styles.savingsBumpStyle}>
                    <TextPrimitive as="span" style={styles.resolveSavingsTextStyle(selected)}>
                      {props.annualSavingsLabel}
                    </TextPrimitive>
                  </Box>
                ) : null}
              </PressablePrimitive>
            );
          })}
        </Box>
      </Box>

      <Box style={styles.gridStyle}>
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
