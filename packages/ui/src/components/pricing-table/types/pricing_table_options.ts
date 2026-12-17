import type { PricingBillingCycle } from "./pricing_billing_cycle.js";

export interface PricingTableOptions {
  readonly billingCycle?: PricingBillingCycle | undefined;
  readonly defaultBillingCycle?: PricingBillingCycle | undefined;
}
