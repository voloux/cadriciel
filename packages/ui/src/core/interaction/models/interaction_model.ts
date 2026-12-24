import { BaseModel } from "../../mvc/index.js";

import type { InteractionEvent } from "../types/interaction_event.js";
import type { InteractionOptions } from "../types/interaction_options.js";
import type { InteractionState } from "../types/interaction_state.js";

export class InteractionModel extends BaseModel<InteractionState> {
  readonly #dragSlopPx: number;
  readonly #holdDurationMs: number;
  readonly #initialBase: Omit<InteractionState, "visualState">;

  constructor(options?: InteractionOptions) {
    const initialBase: Omit<InteractionState, "visualState"> = {
      hovered: false,
      pressed: false,
      focused: false,
      focusVisible: false,
      selected: options?.selected ?? false,
      disabled: options?.disabled ?? false,
      loading: options?.loading ?? false,
      invalid: options?.invalid ?? false,
      pointerType: options?.pointerType ?? "fine",
      pressOriginX: null,
      pressOriginY: null,
      pressCancelledByDrag: false,
      holdProgress: 0,
      holdMilestone: 0,
      holdConfirmed: false,
    };
    super(InteractionModel.#buildState(initialBase));
    this.#dragSlopPx = options?.dragSlopPx ?? 8;
    this.#holdDurationMs = options?.holdDurationMs ?? 800;
    this.#initialBase = initialBase;
  }

  static #resolveVisualState(
    state: Omit<InteractionState, "visualState">,
  ): InteractionState["visualState"] {
    if (state.disabled) {
      return "disabled";
    }
    if (state.loading) {
      return "loading";
    }
    if (state.invalid) {
      return "invalid";
    }
    if (state.pressed) {
      return "press";
    }
    if (state.focusVisible) {
      return "focus";
    }
    if (state.selected) {
      return "selected";
    }
    if (state.hovered && state.pointerType === "fine") {
      return "hover";
    }
    return "rest";
  }

  static #resolveHoldMilestone(progress: number): 0 | 25 | 50 | 75 | 100 {
    if (progress >= 1) {
      return 100;
    }
    if (progress >= 0.75) {
      return 75;
    }
    if (progress >= 0.5) {
      return 50;
    }
    if (progress >= 0.25) {
      return 25;
    }
    return 0;
  }

  static #buildState(base: Omit<InteractionState, "visualState">): InteractionState {
    return { ...base, visualState: InteractionModel.#resolveVisualState(base) };
  }

  send(event: InteractionEvent): InteractionState {
    const state = this.getState();

    switch (event.type) {
      case "RESET": {
        return this.#emit(this.#initialBase);
      }
      case "SET_DISABLED": {
        return this.#emit({
          ...state,
          disabled: event.value,
          pressed: event.value ? false : state.pressed,
          hovered: event.value ? false : state.hovered,
          holdProgress: event.value ? 0 : state.holdProgress,
          holdMilestone: event.value ? 0 : state.holdMilestone,
        });
      }
      case "SET_LOADING": {
        return this.#emit({
          ...state,
          loading: event.value,
          pressed: event.value ? false : state.pressed,
        });
      }
      case "SET_INVALID": {
        return this.#emit({ ...state, invalid: event.value });
      }
      case "SET_SELECTED": {
        return this.#emit({ ...state, selected: event.value });
      }
      case "POINTER_ENTER": {
        if (state.disabled || state.loading) {
          return state;
        }
        const pointerType = event.pointerType ?? state.pointerType;
        return this.#emit({ ...state, pointerType, hovered: pointerType === "fine" });
      }
      case "POINTER_LEAVE": {
        return this.#emit({ ...state, hovered: false });
      }
      case "POINTER_DOWN": {
        if (state.disabled || state.loading) {
          return state;
        }
        const pointerType = event.pointerType ?? state.pointerType;
        return this.#emit({
          ...state,
          pointerType,
          hovered: pointerType === "fine" ? state.hovered : false,
          pressed: true,
          pressOriginX: event.x ?? null,
          pressOriginY: event.y ?? null,
          pressCancelledByDrag: false,
          holdProgress: 0,
          holdMilestone: 0,
          holdConfirmed: false,
        });
      }
      case "POINTER_MOVE": {
        if (!state.pressed || state.pressOriginX === null || state.pressOriginY === null) {
          return state;
        }
        const dx = event.x - state.pressOriginX;
        const dy = event.y - state.pressOriginY;
        const distance = Math.hypot(dx, dy);
        if (distance > this.#dragSlopPx) {
          return this.#emit({
            ...state,
            pressed: false,
            pressOriginX: null,
            pressOriginY: null,
            pressCancelledByDrag: true,
            holdProgress: 0,
            holdMilestone: 0,
            holdConfirmed: false,
          });
        }
        return state;
      }
      case "POINTER_UP":
      case "POINTER_CANCEL": {
        return this.#emit({
          ...state,
          pressed: false,
          pressOriginX: null,
          pressOriginY: null,
          holdProgress: state.holdConfirmed ? 1 : 0,
          holdMilestone: state.holdConfirmed ? 100 : 0,
        });
      }
      // A disabled control only reports focus when it was asked to stay focusable, so that people
      // can still find it; it then needs a focus indicator like any other.
      case "FOCUS": {
        return this.#emit({ ...state, focused: true, focusVisible: event.visible });
      }
      case "BLUR": {
        return this.#emit({ ...state, focused: false, focusVisible: false });
      }
      case "HOLD_TICK": {
        if (!state.pressed || state.disabled || state.loading) {
          return state;
        }
        const safeDuration = this.#holdDurationMs > 0 ? this.#holdDurationMs : 1;
        const rawProgress = Math.max(0, Math.min(1, event.elapsedMs / safeDuration));
        const milestone = InteractionModel.#resolveHoldMilestone(rawProgress);
        return this.#emit({
          ...state,
          holdProgress: rawProgress,
          holdMilestone: milestone,
          holdConfirmed: milestone === 100,
        });
      }
    }
  }

  #emit(nextBase: Omit<InteractionState, "visualState">): InteractionState {
    const next = InteractionModel.#buildState(nextBase);
    this.setState(next);
    return next;
  }
}
