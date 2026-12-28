import { BaseModel } from "@voloux/ui/core";

import type { InteractiveSurfaceState } from "../types/interactive_surface_state.js";
import type { MagnetOffset } from "../types/magnet_offset.js";
import type { RippleState } from "../types/ripple_state.js";

export class InteractiveSurfaceModel extends BaseModel<InteractiveSurfaceState> {
  static readonly ZERO_OFFSET: MagnetOffset = { x: 0, y: 0 };
  static readonly MAX_RIPPLES = 3;

  constructor(
    initialState: InteractiveSurfaceState = {
      hovered: false,
      pressed: false,
      focusVisible: false,
      hasKeyboardFocus: false,
      magnetOffset: InteractiveSurfaceModel.ZERO_OFFSET,
      ripples: [],
    },
  ) {
    super(initialState);
  }

  setHovered(hovered: boolean): void {
    this.updateState((prev) => (prev.hovered === hovered ? prev : { ...prev, hovered }));
  }

  setPressed(pressed: boolean): void {
    this.updateState((prev) => (prev.pressed === pressed ? prev : { ...prev, pressed }));
  }

  setFocusVisible(focusVisible: boolean): void {
    this.updateState((prev) =>
      prev.focusVisible === focusVisible ? prev : { ...prev, focusVisible },
    );
  }

  /** Draws nothing again: only a control that is disabled later depends on it. */
  setKeyboardFocus(hasKeyboardFocus: boolean): void {
    this.syncStateSilent((prev) => ({ ...prev, hasKeyboardFocus }));
  }

  setMagnetOffset(magnetOffset: MagnetOffset): void {
    this.updateState((prev) =>
      prev.magnetOffset.x === magnetOffset.x && prev.magnetOffset.y === magnetOffset.y
        ? prev
        : { ...prev, magnetOffset },
    );
  }

  resetPointerLeave(): void {
    this.updateState((prev) => ({
      ...prev,
      hovered: false,
      pressed: false,
      magnetOffset: InteractiveSurfaceModel.ZERO_OFFSET,
    }));
  }

  resetBlur(): void {
    this.updateState((prev) => ({
      ...prev,
      focusVisible: false,
      hasKeyboardFocus: false,
      pressed: false,
      magnetOffset: InteractiveSurfaceModel.ZERO_OFFSET,
    }));
  }

  addRipple(ripple: RippleState): readonly RippleState[] {
    const prev = this.getState();
    const next = [...prev.ripples, ripple];
    if (next.length > InteractiveSurfaceModel.MAX_RIPPLES) {
      const cutoff = next.length - InteractiveSurfaceModel.MAX_RIPPLES;
      const evicted = next.slice(0, cutoff);
      this.setState({ ...prev, ripples: next.slice(cutoff) });
      return evicted;
    }
    this.setState({ ...prev, ripples: next });
    return [];
  }

  removeRipple(id: number): void {
    this.updateState((prev) => {
      const filtered = prev.ripples.filter((item) => item.id !== id);
      return filtered.length === prev.ripples.length ? prev : { ...prev, ripples: filtered };
    });
  }
}
