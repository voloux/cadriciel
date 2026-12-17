import { PresentationController } from "@voloux/ui/core";

import { SpinnerModel } from "../models/spinner_model.js";

import type { SpinnerDot } from "../types/spinner_dot.js";
import type { SpinnerOptions } from "../types/spinner_options.js";
import type { SpinnerState } from "../types/spinner_state.js";

export class SpinnerController extends PresentationController<SpinnerState, SpinnerModel> {
  static readonly DOT_DESCRIPTORS: readonly SpinnerDot[] = [
    { key: "dot-leading", opacity: 0.4, delayMs: 0 },
    { key: "dot-middle", opacity: 0.7, delayMs: 160 },
    { key: "dot-trailing", opacity: 1, delayMs: 320 },
  ];

  constructor(modelOrOptions?: SpinnerModel | SpinnerOptions) {
    super(
      modelOrOptions instanceof SpinnerModel ? modelOrOptions : new SpinnerModel(modelOrOptions),
    );
  }

  syncOptions(options: SpinnerOptions): void {
    this.model.syncOptions(options);
  }
}
