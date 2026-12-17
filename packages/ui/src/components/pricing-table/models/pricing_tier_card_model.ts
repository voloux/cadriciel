import { BaseModel } from "@voloux/ui/core";

import type { PricingBillingCycle } from "../types/pricing_billing_cycle.js";
import type { PricingTier } from "../types/pricing_tier.js";
import type { PricingTierCardState } from "../types/pricing_tier_card_state.js";

export class PricingTierCardModel extends BaseModel<PricingTierCardState> {
  constructor() {
    super({ ctaHovered: false, ctaPressed: false, ctaFocused: false });
  }

  static resolveActivePrice(tier: PricingTier, cycle: PricingBillingCycle): number {
    return cycle === "annual" ? tier.annualPrice : tier.monthlyPrice;
  }

  static resolvePeriodSuffix(cycle: PricingBillingCycle): "/yr" | "/mo" {
    return cycle === "annual" ? "/yr" : "/mo";
  }

  setCtaHovered(ctaHovered: boolean): void {
    const current = this.getState();
    const nextPressed = ctaHovered ? current.ctaPressed : false;
    if (current.ctaHovered === ctaHovered && current.ctaPressed === nextPressed) {
      return;
    }
    this.setState({ ...current, ctaHovered, ctaPressed: nextPressed });
  }

  setCtaPressed(ctaPressed: boolean): void {
    const current = this.getState();
    if (current.ctaPressed === ctaPressed) {
      return;
    }
    this.setState({ ...current, ctaPressed });
  }

  setCtaFocused(ctaFocused: boolean): void {
    const current = this.getState();
    if (current.ctaFocused === ctaFocused) {
      return;
    }
    this.setState({ ...current, ctaFocused });
  }
}
