import { BaseModel } from "@voloux/ui/core";

import type { BoundingRect } from "@voloux/ui/core";

import type { CoachmarkState } from "../types/coachmark_state.js";

export class CoachmarkModel extends BaseModel<CoachmarkState> {
  static readonly DEFAULT_FLOATING_RECT: BoundingRect = { x: 0, y: 0, width: 320, height: 180 };

  constructor(defaultStep = 0) {
    super({
      uncontrolledStep: defaultStep,
      targetRect: null,
      hasLookedForTarget: false,
      isGliding: false,
      cardRect: CoachmarkModel.DEFAULT_FLOATING_RECT,
    });
  }

  setUncontrolledStep(uncontrolledStep: number): void {
    this.setState({ ...this.getState(), uncontrolledStep });
  }

  setTarget(targetRect: BoundingRect | null, isGliding: boolean): void {
    this.setState({ ...this.getState(), targetRect, isGliding, hasLookedForTarget: true });
  }

  endGlide(): void {
    this.setState({ ...this.getState(), isGliding: false });
  }

  restart(uncontrolledStep: number): void {
    this.setState({
      ...this.getState(),
      uncontrolledStep,
      targetRect: null,
      isGliding: false,
      hasLookedForTarget: false,
    });
  }

  setCardRect(cardRect: BoundingRect): void {
    this.setState({ ...this.getState(), cardRect });
  }
}
