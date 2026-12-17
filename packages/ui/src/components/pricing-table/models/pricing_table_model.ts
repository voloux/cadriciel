import { BaseModel } from "@voloux/ui/core";

import type { PricingBillingCycle } from "../types/pricing_billing_cycle.js";
import type { PricingTableOptions } from "../types/pricing_table_options.js";
import type { PricingTableState } from "../types/pricing_table_state.js";

export class PricingTableModel extends BaseModel<PricingTableState> {
  constructor(options: PricingTableOptions = {}) {
    super({
      internalCycle: options.defaultBillingCycle ?? "monthly",
      controlledCycle: options.billingCycle,
    });
  }

  syncOptions(options: PricingTableOptions): void {
    this.syncStateSilent((prev) =>
      prev.controlledCycle === options.billingCycle
        ? prev
        : { ...prev, controlledCycle: options.billingCycle },
    );
  }

  getActiveCycle(): PricingBillingCycle {
    const current = this.getState();
    return current.controlledCycle ?? current.internalCycle;
  }

  selectCycle(nextCycle: PricingBillingCycle): void {
    const current = this.getState();
    if (current.controlledCycle === undefined && current.internalCycle !== nextCycle) {
      this.setState({ ...current, internalCycle: nextCycle });
    }
  }
}
