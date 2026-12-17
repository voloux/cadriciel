import { InteractionController } from "@voloux/ui/core";

import { BackToTopModel } from "../models/back_to_top_model.js";

import type { InteractionOptions } from "@voloux/ui/core";
import type { HapticEvent } from "@voloux/ui/motion";

export class BackToTopController extends InteractionController {
  constructor(modelOrOptions?: BackToTopModel | InteractionOptions) {
    super(
      modelOrOptions instanceof BackToTopModel
        ? modelOrOptions
        : new BackToTopModel(modelOrOptions),
    );
  }

  syncDisabled(disabled: boolean): void {
    if (this.getState().disabled === disabled) {
      return;
    }
    this.runSilent(() => {
      this.send({ type: "SET_DISABLED", value: disabled });
    });
  }

  handlePress(context: {
    readonly disabled: boolean;
    readonly onPress?: (() => void) | undefined;
    readonly onHaptic?: ((event: HapticEvent) => void) | undefined;
  }): void {
    if (context.disabled) {
      return;
    }
    context.onHaptic?.("impactLight");
    context.onPress?.();
  }

  handleHoverIn(disabled: boolean): void {
    if (!disabled) {
      this.send({ type: "POINTER_ENTER", pointerType: "fine" });
    }
  }

  handleHoverOut(): void {
    this.send({ type: "POINTER_LEAVE" });
    this.send({ type: "POINTER_CANCEL" });
  }

  handlePressIn(disabled: boolean): void {
    if (!disabled) {
      this.send({ type: "POINTER_DOWN", pointerType: "fine" });
    }
  }

  handlePressOut(): void {
    this.send({ type: "POINTER_UP" });
  }
}
