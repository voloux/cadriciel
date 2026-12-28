import { InteractionController } from "@voloux/ui/core";

import { ReleaseClickController } from "../../../shared/index.js";
import { CardModel } from "../models/card_model.js";
import { ContentPressController } from "./content_press_controller.js";

import type { InteractionOptions } from "@voloux/ui/core";
import type { HapticEvent } from "@voloux/ui/motion";
import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { ReleasedPointer } from "../../../shared/index.js";
import type { ContentPressEvent } from "../types/content_press_event.js";

export class CardController extends InteractionController {
  readonly #cardModel: CardModel;
  readonly #contentPress = new ContentPressController();
  readonly #releaseClick = new ReleaseClickController();
  #pressedPointer: ReleasedPointer = {};

  constructor(modelOrOptions?: CardModel | InteractionOptions) {
    const model =
      modelOrOptions instanceof CardModel ? modelOrOptions : new CardModel(modelOrOptions);
    super(model);
    this.#cardModel = model;
  }

  syncExternal(disabled: boolean, selected: boolean): void {
    this.#cardModel.syncExternal(disabled, selected);
  }

  /** Takes the button behind the content, which gets the focus with a press on the content. */
  readonly setButton = (node: unknown): void => {
    this.#contentPress.setButton(node);
  };

  handleHoverIn(): void {
    this.send({ type: "POINTER_ENTER", pointerType: "fine" });
  }

  handleHoverOut(): void {
    this.send({ type: "POINTER_LEAVE" });
    this.send({ type: "POINTER_UP" });
  }

  /** Follows a press on the content, or on the button behind it when there is no event. */
  handlePointerDown(event?: ContentPressEvent): boolean {
    const isOwnPress = event === undefined || this.#contentPress.begin(event);
    if (this.getState().disabled || !isOwnPress) {
      return false;
    }
    this.#releaseClick.end();
    // React takes the element away from the event once it has been handled.
    const { currentTarget, pointerId, pointerType } = event ?? {};
    this.#pressedPointer = { currentTarget, pointerId, pointerType };
    this.send({ type: "POINTER_DOWN", pointerType: "fine" });
    return true;
  }

  /** Returns `false` when something in the content has taken the press, such as a dragged item. */
  handlePointerMove(): boolean {
    if (!this.#contentPress.isTaken()) {
      return true;
    }
    if (this.getState().pressed) {
      this.handlePointerCancel();
    }
    return false;
  }

  handlePointerUp(): void {
    this.send({ type: "POINTER_UP" });
  }

  handlePointerCancel(): void {
    this.send({ type: "POINTER_CANCEL" });
  }

  handleLongPress(onLongPress?: () => void): void {
    if (this.#contentPress.isTaken()) {
      return;
    }
    this.#releaseClick.expectAfterRelease(this.#pressedPointer);
    this.send({ type: "POINTER_UP" });
    this.#contentPress.focusButton();
    onLongPress?.();
  }

  handleFocus(shouldShowFocusRing: boolean): void {
    this.send({ type: "FOCUS", visible: shouldShowFocusRing });
  }

  handleBlur(): void {
    this.send({ type: "BLUR" });
    this.send({ type: "POINTER_UP" });
  }

  handleClick(
    event: ContentPressEvent | undefined,
    interactive: boolean,
    onPress?: () => void,
    onTactile?: (event: HapticEvent) => void,
  ): boolean {
    if (this.#releaseClick.consumeClick()) {
      return false;
    }
    if (!interactive || this.getState().disabled) {
      return false;
    }
    if (event !== undefined && !this.#contentPress.accept(event)) {
      return false;
    }
    onTactile?.("selection");
    onPress?.();
    return true;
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
    this.#releaseClick.end();
  }
}
