import { InteractionController } from "@voloux/ui/core";

import { TopAppBarModel } from "../models/top_app_bar_model.js";

import type { InteractionOptions } from "@voloux/ui/core";
import type { HapticEvent } from "@voloux/ui/motion";

export class TopAppBarController extends InteractionController {
  constructor(modelOrOptions?: TopAppBarModel | InteractionOptions) {
    super(
      modelOrOptions instanceof TopAppBarModel
        ? modelOrOptions
        : new TopAppBarModel(modelOrOptions),
    );
  }

  handleBackHoverIn(): void {
    this.send({ type: "POINTER_ENTER", pointerType: "fine" });
  }

  handleBackHoverOut(): void {
    this.send({ type: "POINTER_LEAVE" });
  }

  handleBackPress(callbacks?: {
    readonly onBack?: (() => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    callbacks?.onHaptic?.("selection");
    callbacks?.onBack?.();
  }
}
