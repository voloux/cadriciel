import type { PricingBillingCycle } from "./pricing_billing_cycle.js";
import type { PricingTier } from "./pricing_tier.js";

export interface PricingTierCardProps {
  readonly tier: PricingTier;
  readonly activeCycle: PricingBillingCycle;
  readonly currency: string;
  readonly locale: string;
  readonly reducedMotion: boolean;
  readonly testId: string | undefined;
  readonly onSelectTier: ((tier: PricingTier, cycle: PricingBillingCycle) => void) | undefined;
}
