import { InteractionController } from "@voloux/ui/core";

import { LinkModel } from "../models/link_model.js";

import type { InteractionOptions } from "@voloux/ui/core";

import type { LinkUnderline } from "../types/link_underline.js";

export class LinkController extends InteractionController {
  readonly #linkModel: LinkModel;

  constructor(modelOrOptions?: LinkModel | InteractionOptions) {
    const model =
      modelOrOptions instanceof LinkModel ? modelOrOptions : new LinkModel(modelOrOptions);
    super(model);
    this.#linkModel = model;
  }

  syncDisabled(disabled: boolean): void {
    this.#linkModel.syncDisabled(disabled);
  }

  canTriggerPress(): boolean {
    return !this.getState().disabled;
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

  shouldShowUnderline(underline: LinkUnderline): boolean {
    const state = this.getState();
    return (
      underline === "always" || (underline === "hover" && (state.hovered || state.focusVisible))
    );
  }
}
