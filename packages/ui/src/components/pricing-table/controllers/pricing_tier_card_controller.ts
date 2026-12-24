import { formatTierPrice } from "../utils/format_tier_price.js";

import type { PricingBillingCycle } from "../types/pricing_billing_cycle.js";
import type { PricingTier } from "../types/pricing_tier.js";

export class PricingTierCardController {
  static resolveActivePrice(tier: PricingTier, cycle: PricingBillingCycle): number {
    return cycle === "annual" ? tier.annualPrice : tier.monthlyPrice;
  }

  static resolvePeriodSuffix(cycle: PricingBillingCycle): "/yr" | "/mo" {
    return cycle === "annual" ? "/yr" : "/mo";
  }

  static formatDisplayPrices(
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
}
