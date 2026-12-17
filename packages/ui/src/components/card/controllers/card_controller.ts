import { InteractionController } from "@voloux/ui/core";

import { CardModel } from "../models/card_model.js";
import { isFocusFromDescendant } from "../utils/is_focus_from_descendant.js";
import { isNestedInteractiveEvent } from "../utils/is_nested_interactive_event.js";

import type { InteractionOptions } from "@voloux/ui/core";
import type { HapticEvent } from "@voloux/ui/motion";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { CardKeyEvent } from "../types/card_key_event.js";

export class CardController extends InteractionController {
  readonly #cardModel: CardModel;
  #longPressFired = false;

  constructor(modelOrOptions?: CardModel | InteractionOptions) {
    const model =
      modelOrOptions instanceof CardModel ? modelOrOptions : new CardModel(modelOrOptions);
    super(model);
    this.#cardModel = model;
  }

  syncExternal(disabled: boolean, selected: boolean): void {
    this.#cardModel.syncExternal(disabled, selected);
  }

  handleHoverIn(): void {
    this.send({ type: "POINTER_ENTER", pointerType: "fine" });
  }

  handleHoverOut(): void {
    this.send({ type: "POINTER_LEAVE" });
    this.send({ type: "POINTER_UP" });
  }

  handlePointerDown(event: unknown): boolean {
    if (this.getState().disabled || isNestedInteractiveEvent(event)) {
      return false;
    }
    this.#longPressFired = false;
    this.send({ type: "POINTER_DOWN", pointerType: "fine" });
    return true;
  }

  handlePointerUp(): void {
    this.send({ type: "POINTER_UP" });
  }

  handlePointerCancel(): void {
    this.send({ type: "POINTER_CANCEL" });
  }

  handleLongPress(onLongPress?: () => void): void {
    this.#longPressFired = true;
    this.send({ type: "POINTER_UP" });
    onLongPress?.();
  }

  handleFocus(event: unknown, shouldShowFocusRing: boolean): void {
    const visible = !isFocusFromDescendant(event) && shouldShowFocusRing;
    this.send({ type: "FOCUS", visible });
  }

  handleBlur(): void {
    this.send({ type: "BLUR" });
    this.send({ type: "POINTER_UP" });
  }

  handleClick(
    event: unknown,
    interactive: boolean,
    onPress?: () => void,
    onTactile?: (event: HapticEvent) => void,
  ): boolean {
    if (this.#longPressFired) {
      this.#longPressFired = false;
      return false;
    }
    if (!interactive || this.getState().disabled || isNestedInteractiveEvent(event)) {
      return false;
    }
    onTactile?.("selection");
    onPress?.();
    return true;
  }

  handleKeyDown(
    event: CardKeyEvent,
    interactive: boolean,
    onPress?: () => void,
    onTactile?: (event: HapticEvent) => void,
  ): boolean {
    if (!interactive || this.getState().disabled || isNestedInteractiveEvent(event)) {
      return false;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onTactile?.("selection");
      onPress?.();
      return true;
    }
    return false;
  }

  resolveSurfaceState(interactive: boolean): SurfaceInteractionState {
    const state = this.getState();
    if (state.disabled) {
      return "disabled";
    }
    if (interactive && state.pressed) {
      return "press";
    }
    if (interactive && state.focusVisible) {
      return "focus";
    }
    if (interactive && state.hovered) {
      return "hover";
    }
    if (state.selected) {
      return "selected";
    }
    return "rest";
  }

  protected override onUnmount(): void {
    this.#longPressFired = false;
  }
}
