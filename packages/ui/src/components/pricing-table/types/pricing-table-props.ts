import type { PrimitiveStyle } from "@voloux/ui/primitives";

import type { PricingBillingCycle } from "./pricing-billing-cycle.js";
import type { PricingTier } from "./pricing-tier.js";

export interface PricingTableProps {
  readonly tiers: readonly PricingTier[];
  readonly billingCycle?: PricingBillingCycle | undefined;
  readonly defaultBillingCycle?: PricingBillingCycle | undefined;
  readonly currency?: string | undefined;
  readonly locale?: string | undefined;
  readonly annualSavingsLabel?: string | undefined;
  readonly onBillingCycleChange?: ((cycle: PricingBillingCycle) => void) | undefined;
  readonly onSelectTier?:
    | ((tier: PricingTier, billingCycle: PricingBillingCycle) => void)
    | undefined;
  readonly id?: string | undefined;
  readonly ariaLabel?: string | undefined;
  readonly testId?: string | undefined;
  readonly style?: PrimitiveStyle | undefined;
}
