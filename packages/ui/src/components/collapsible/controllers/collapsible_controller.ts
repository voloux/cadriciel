import { BaseController, DisclosureController } from "@voloux/ui/core";

import { CollapsibleModel } from "../models/collapsible_model.js";

import type { HapticEvent } from "@voloux/ui/motion";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { CollapsibleModelOptions } from "../types/collapsible_model_options.js";
import type { CollapsibleState } from "../types/collapsible_state.js";

export class CollapsibleController extends BaseController<CollapsibleState, CollapsibleModel> {
  readonly #disclosureController: DisclosureController;

  constructor(modelOrOptions?: CollapsibleModel | CollapsibleModelOptions) {
    const model =
      modelOrOptions instanceof CollapsibleModel
        ? modelOrOptions
        : new CollapsibleModel(modelOrOptions);
    super(model);
    this.#disclosureController = new DisclosureController(model.getDisclosureModel());
  }

  getDisclosureController(): DisclosureController {
    return this.#disclosureController;
  }

  syncOptions(options: CollapsibleModelOptions): void {
    this.model.syncOptions(options);
  }

  toggle(
    onOpenChange?: (open: boolean) => void,
    onTactile?: (event: HapticEvent) => void,
  ): boolean | null {
    const nextOpen = this.model.toggle();
    if (nextOpen === null) {
      return null;
    }
    onTactile?.("selection");
    onOpenChange?.(nextOpen);
    return nextOpen;
  }

  handleHoverIn(): void {
    this.model.setHovered(true);
  }

  handleHoverOut(): void {
    this.model.setHovered(false);
  }

  handlePressIn(): void {
    this.model.setPressed(true);
  }

  handlePressOut(): void {
    this.model.setPressed(false);
  }

  handleFocus(shouldShowFocusRing: boolean): void {
    this.model.setFocused(shouldShowFocusRing);
  }

  handleBlur(): void {
    this.model.setFocused(false);
  }

  resolveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (state.pressed) {
      return "press";
    }
    if (state.focused) {
      return "focus";
    }
    if (state.hovered) {
      return "hover";
    }
    return "rest";
  }
}
