import { BaseModel } from "@voloux/ui/core";

import type { BoundingRect } from "@voloux/ui/core";

import type { CoachmarkControlId } from "../types/coachmark_control_id.js";
import type { CoachmarkState } from "../types/coachmark_state.js";

export class CoachmarkModel extends BaseModel<CoachmarkState> {
  static readonly DEFAULT_FLOATING_RECT: BoundingRect = { x: 0, y: 0, width: 320, height: 180 };

  constructor(defaultStep = 0) {
    super({
      uncontrolledStep: defaultStep,
      targetRect: null,
      cardRect: CoachmarkModel.DEFAULT_FLOATING_RECT,
      hoveredBtn: null,
      focusedBtn: null,
    });
  }

  setUncontrolledStep(uncontrolledStep: number): void {
    const state = this.getState();
    if (state.uncontrolledStep !== uncontrolledStep) {
      this.setState({ ...state, uncontrolledStep });
    }
  }

  setTargetRect(targetRect: BoundingRect | null): void {
    const state = this.getState();
    if (
      state.targetRect === targetRect ||
      (state.targetRect !== null &&
        targetRect !== null &&
        state.targetRect.x === targetRect.x &&
        state.targetRect.y === targetRect.y &&
        state.targetRect.width === targetRect.width &&
        state.targetRect.height === targetRect.height)
    ) {
      return;
    }
    this.setState({ ...state, targetRect });
  }

  setCardRect(cardRect: BoundingRect): void {
    const state = this.getState();
    if (
      state.cardRect.x === cardRect.x &&
      state.cardRect.y === cardRect.y &&
      state.cardRect.width === cardRect.width &&
      state.cardRect.height === cardRect.height
    ) {
      return;
    }
    this.setState({ ...state, cardRect });
  }

  setHoveredBtn(hoveredBtn: CoachmarkControlId | null): void {
    const state = this.getState();
    if (state.hoveredBtn !== hoveredBtn) {
      this.setState({ ...state, hoveredBtn });
    }
  }

  setFocusedBtn(focusedBtn: CoachmarkControlId | null): void {
    const state = this.getState();
    if (state.focusedBtn !== focusedBtn) {
      this.setState({ ...state, focusedBtn });
    }
  }
}
