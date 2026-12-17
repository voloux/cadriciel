import { InteractionController } from "@voloux/ui/core";

import { HoldToConfirmButtonModel } from "../models/hold_to_confirm_button_model.js";

import type { InteractionOptions } from "@voloux/ui/core";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { KeyUpTargetNode } from "../types/key_up_target_node.js";

export class HoldToConfirmButtonController extends InteractionController {
  static readonly DEFAULT_DURATION_MS = 1200;

  readonly #holdModel: HoldToConfirmButtonModel;

  constructor(modelOrOptions?: HoldToConfirmButtonModel | InteractionOptions) {
    const model =
      modelOrOptions instanceof HoldToConfirmButtonModel
        ? modelOrOptions
        : new HoldToConfirmButtonModel(modelOrOptions);
    super(model);
    this.#holdModel = model;
  }

  static isKeyUpTargetNode(node: unknown): node is KeyUpTargetNode {
    return (
      node !== null &&
      typeof node === "object" &&
      "addEventListener" in node &&
      typeof node.addEventListener === "function" &&
      "removeEventListener" in node &&
      typeof node.removeEventListener === "function"
    );
  }

  syncDisabled(disabled: boolean): void {
    this.#holdModel.syncDisabled(disabled);
  }

  handleHoverIn(): void {
    this.send({ type: "POINTER_ENTER", pointerType: "fine" });
  }

  handleHoverOut(): void {
    this.send({ type: "POINTER_LEAVE" });
  }

  handleFocus(focusVisible: boolean): void {
    this.send({ type: "FOCUS", visible: focusVisible });
  }

  handleBlur(): void {
    this.send({ type: "BLUR" });
  }

  resolveSurfaceState(holding: boolean): SurfaceInteractionState {
    const state = this.getState();
    return InteractionController.deriveSurfaceState(
      state.disabled,
      false,
      holding,
      state.focusVisible,
      state.hovered,
    );
  }
}
