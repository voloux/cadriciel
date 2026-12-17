import { PresentationController } from "@voloux/ui/core";

import { StackModel } from "../models/stack_model.js";

import type { StackOptions } from "../types/stack_options.js";
import type { StackState } from "../types/stack_state.js";

export class StackController extends PresentationController<StackState, StackModel> {
  constructor(modelOrOptions?: StackModel | StackOptions) {
    super(modelOrOptions instanceof StackModel ? modelOrOptions : new StackModel(modelOrOptions));
  }

  static extractStableKey(child: unknown, fallbackCounter: number): string {
    if (
      typeof child === "object" &&
      child !== null &&
      "key" in child &&
      typeof child.key === "string"
    ) {
      return child.key;
    }
    return `item-${String(fallbackCounter)}`;
  }

  syncOptions(options: StackOptions): void {
    this.model.syncOptions(options);
  }
}
