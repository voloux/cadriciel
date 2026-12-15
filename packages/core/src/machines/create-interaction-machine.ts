import type { InteractionEvent } from "../types/interaction-event.js";
import type { InteractionMachine } from "../types/interaction-machine.js";
import type { InteractionState } from "../types/interaction-state.js";

function resolveVisualState(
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

function resolveHoldMilestone(progress: number): 0 | 25 | 50 | 75 | 100 {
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

function buildState(base: Omit<InteractionState, "visualState">): InteractionState {
  return { ...base, visualState: resolveVisualState(base) };
}

export function createInteractionMachine(options?: {
  readonly dragSlopPx?: number | undefined;
  readonly holdDurationMs?: number | undefined;
  readonly selected?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly loading?: boolean | undefined;
  readonly invalid?: boolean | undefined;
  readonly pointerType?: "fine" | "coarse" | undefined;
}): InteractionMachine {
  const dragSlopPx = options?.dragSlopPx ?? 8;
  const holdDurationMs = options?.holdDurationMs ?? 800;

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

  let state: InteractionState = buildState(initialBase);
  const listeners = new Set<(next: InteractionState) => void>();

  function emit(nextBase: Omit<InteractionState, "visualState">): InteractionState {
    state = buildState(nextBase);
    for (const listener of listeners) {
      listener(state);
    }
    return state;
  }

  function send(event: InteractionEvent): InteractionState {
    switch (event.type) {
      case "RESET": {
        return emit(initialBase);
      }
      case "SET_DISABLED": {
        return emit({
          ...state,
          disabled: event.value,
          pressed: event.value ? false : state.pressed,
          hovered: event.value ? false : state.hovered,
          holdProgress: event.value ? 0 : state.holdProgress,
          holdMilestone: event.value ? 0 : state.holdMilestone,
        });
      }
      case "SET_LOADING": {
        return emit({
          ...state,
          loading: event.value,
          pressed: event.value ? false : state.pressed,
        });
      }
      case "SET_INVALID": {
        return emit({ ...state, invalid: event.value });
      }
      case "SET_SELECTED": {
        return emit({ ...state, selected: event.value });
      }
      case "POINTER_ENTER": {
        if (state.disabled || state.loading) {
          return state;
        }
        const pointerType = event.pointerType ?? state.pointerType;
        return emit({ ...state, pointerType, hovered: pointerType === "fine" });
      }
      case "POINTER_LEAVE": {
        return emit({ ...state, hovered: false });
      }
      case "POINTER_DOWN": {
        if (state.disabled || state.loading) {
          return state;
        }
        const pointerType = event.pointerType ?? state.pointerType;
        return emit({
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
        if (distance > dragSlopPx) {
          return emit({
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
        return emit({
          ...state,
          pressed: false,
          pressOriginX: null,
          pressOriginY: null,
          holdProgress: state.holdConfirmed ? 1 : 0,
          holdMilestone: state.holdConfirmed ? 100 : 0,
        });
      }
      case "FOCUS": {
        if (state.disabled) {
          return state;
        }
        return emit({ ...state, focused: true, focusVisible: event.visible });
      }
      case "BLUR": {
        return emit({ ...state, focused: false, focusVisible: false });
      }
      case "HOLD_TICK": {
        if (!state.pressed || state.disabled || state.loading) {
          return state;
        }
        const safeDuration = holdDurationMs > 0 ? holdDurationMs : 1;
        const rawProgress = Math.max(0, Math.min(1, event.elapsedMs / safeDuration));
        const milestone = resolveHoldMilestone(rawProgress);
        return emit({
          ...state,
          holdProgress: rawProgress,
          holdMilestone: milestone,
          holdConfirmed: milestone === 100,
        });
      }
    }
  }

  return {
    getState: () => state,
    send,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
