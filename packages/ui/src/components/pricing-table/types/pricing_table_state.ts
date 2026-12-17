import type { PricingBillingCycle } from "./pricing_billing_cycle.js";

export interface PricingTableState {
  readonly internalCycle: PricingBillingCycle;
  readonly controlledCycle: PricingBillingCycle | undefined;
}
