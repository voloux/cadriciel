import { BaseController } from "@voloux/ui/core";

import { PricingTierCardModel } from "../models/pricing_tier_card_model.js";
import { formatTierPrice } from "../utils/format_tier_price.js";

import type { PricingBillingCycle } from "../types/pricing_billing_cycle.js";
import type { PricingTier } from "../types/pricing_tier.js";
import type { PricingTierCardState } from "../types/pricing_tier_card_state.js";

export class PricingTierCardController extends BaseController<
  PricingTierCardState,
  PricingTierCardModel
> {
  static create(): PricingTierCardController {
    return new PricingTierCardController(new PricingTierCardModel());
  }

  resolveActivePrice(tier: PricingTier, cycle: PricingBillingCycle): number {
    return PricingTierCardModel.resolveActivePrice(tier, cycle);
  }

  resolvePeriodSuffix(cycle: PricingBillingCycle): "/yr" | "/mo" {
    return PricingTierCardModel.resolvePeriodSuffix(cycle);
  }

  formatDisplayPrices(
    activePrice: number,
    animatedPrice: number,
    currency: string,
    locale: string,
  ): {
    readonly exactFormattedPrice: string;
    readonly formattedPrice: string;
    readonly isMorphingPrice: boolean;
  } {
    const exactFormattedPrice = formatTierPrice(activePrice, currency, locale);
    // Only the in-between frames are rounded; once settled the exact (possibly fractional) price
    // is shown, otherwise a 9.99 tier would display as "$10" forever.
    const isMorphingPrice = animatedPrice !== activePrice;
    const formattedPrice = isMorphingPrice
      ? formatTierPrice(Math.round(animatedPrice), currency, locale)
      : exactFormattedPrice;
    return { exactFormattedPrice, formattedPrice, isMorphingPrice };
  }

  setCtaHovered(hovered: boolean): void {
    this.model.setCtaHovered(hovered);
  }

  setCtaPressed(pressed: boolean): void {
    this.model.setCtaPressed(pressed);
  }

  setCtaFocused(focused: boolean): void {
    this.model.setCtaFocused(focused);
  }
}
