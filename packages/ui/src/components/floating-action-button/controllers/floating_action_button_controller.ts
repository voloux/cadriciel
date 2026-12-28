import { BaseController, InteractionController, isBrowserShortcut } from "@voloux/ui/core";

import { DomInteractionController } from "../../../shared/index.js";
import { FloatingActionButtonModel } from "../models/floating_action_button_model.js";

import type { SurfaceInteractionState } from "@voloux/ui/surface";

import type { FabDialNodes } from "../types/fab_dial_nodes.js";
import type { FabKeyEvent } from "../types/fab_key_event.js";
import type { FloatingActionButtonState } from "../types/floating_action_button_state.js";

export class FloatingActionButtonController extends BaseController<
  FloatingActionButtonState,
  FloatingActionButtonModel
> {
  static readonly FAB_SIZE_PX = 56;
  static readonly FAB_ACTION_SIZE_PX = 44;
  static readonly #ACTIONS = "[role='menuitem']:not([disabled], [aria-disabled='true'])";

  constructor(modelOrDisabled?: FloatingActionButtonModel | boolean) {
    super(
      modelOrDisabled instanceof FloatingActionButtonModel
        ? modelOrDisabled
        : new FloatingActionButtonModel(modelOrDisabled === true),
    );
  }

  syncDisabled(disabled: boolean): void {
    this.model.syncDisabled(disabled);
  }

  toggleDial(): void {
    this.model.toggleDial();
  }

  closeDial(focusNode?: unknown): void {
    this.model.setDialOpen(false);
    if (focusNode !== undefined) {
      DomInteractionController.focusDomElement(focusNode);
    }
  }

  /**
   * Escape closes the dial, and the arrow keys lead from the button to the actions and from one of
   * them to the next. The first action is the one next to the button.
   */
  handleDialKeyDown(event: FabKeyEvent, { button, menu, isBelow }: FabDialNodes): void {
    if (!this.getState().dialOpen || isBrowserShortcut(event)) {
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      this.closeDial(button);
      return;
    }
    if (!DomInteractionController.isHtmlElement(menu)) {
      return;
    }
    const actions = [...menu.querySelectorAll(FloatingActionButtonController.#ACTIONS)];
    const { activeElement } = menu.ownerDocument;
    const active = activeElement === null ? -1 : actions.indexOf(activeElement);
    const targets: Readonly<Record<string, number>> = {
      [isBelow ? "ArrowDown" : "ArrowUp"]: active + 1,
      [isBelow ? "ArrowUp" : "ArrowDown"]: Math.max(active, 0) - 1,
      Home: 0,
      End: -1,
    };
    const target = targets[event.key];
    if (target !== undefined) {
      event.preventDefault();
      DomInteractionController.focusDomElement(actions.at(target % actions.length));
    }
  }

  handlePressIn(): void {
    this.model.setPressed(true);
  }

  handlePressOut(): void {
    this.model.setPressed(false);
  }

  handleHoverIn(): void {
    this.model.setHovered(true);
  }

  handleHoverOut(): void {
    this.model.setHovered(false);
    this.model.setPressed(false);
  }

  handleFocus(focusVisible: boolean): void {
    this.model.setFocused(focusVisible);
  }

  handleBlur(): void {
    this.model.setFocused(false);
    this.model.setPressed(false);
  }

  resolveSurfaceState(): SurfaceInteractionState {
    const state = this.getState();
    return InteractionController.deriveSurfaceState(
      state.disabled,
      false,
      state.pressed,
      state.focused,
      state.hovered,
    );
  }
}
