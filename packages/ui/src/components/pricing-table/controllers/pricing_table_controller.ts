import { BaseController, isBrowserShortcut } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { PricingTableModel } from "../models/pricing_table_model.js";

import type { PricingBillingCycle } from "../types/pricing_billing_cycle.js";
import type { PricingTableOptions } from "../types/pricing_table_options.js";
import type { PricingTableState } from "../types/pricing_table_state.js";

export class PricingTableController extends BaseController<PricingTableState, PricingTableModel> {
  static create(options: PricingTableOptions = {}): PricingTableController {
    return new PricingTableController(new PricingTableModel(options));
  }

  syncOptions(options: PricingTableOptions): void {
    this.model.syncOptions(options);
  }

  getActiveCycle(): PricingBillingCycle {
    return this.model.getActiveCycle();
  }

  selectCycle(
    nextCycle: PricingBillingCycle,
    options: {
      readonly onBillingCycleChange?: ((cycle: PricingBillingCycle) => void) | undefined;
      readonly onActiveCycleElementChange?: ((node: unknown) => void) | undefined;
      readonly cycleNode?: unknown;
    },
  ): void {
    const isNew = nextCycle !== this.getActiveCycle();
    this.model.selectCycle(nextCycle);
    if (options.onActiveCycleElementChange !== undefined) {
      options.onActiveCycleElementChange(options.cycleNode ?? null);
    }
    if (isNew) {
      options.onBillingCycleChange?.(nextCycle);
    }
  }

  handleCycleKeyDown(
    event: { readonly key: string; readonly preventDefault: () => void },
    cycle: PricingBillingCycle,
    cycleNodes: Readonly<Record<PricingBillingCycle, unknown>>,
    options: {
      readonly onBillingCycleChange?: ((cycle: PricingBillingCycle) => void) | undefined;
      readonly onActiveCycleElementChange?: ((node: unknown) => void) | undefined;
    },
  ): void {
    if ((event.key !== "ArrowLeft" && event.key !== "ArrowRight") || isBrowserShortcut(event)) {
      return;
    }
    event.preventDefault();
    const nextCycle: PricingBillingCycle = cycle === "monthly" ? "annual" : "monthly";
    const nextNode = cycleNodes[nextCycle];
    this.selectCycle(nextCycle, { ...options, cycleNode: nextNode });
    DomInteractionController.focusDomElement(nextNode);
  }
}
