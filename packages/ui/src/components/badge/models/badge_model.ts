import { BaseModel } from "@voloux/ui/core";

import type { BadgeState } from "../types/badge_state.js";

export class BadgeModel extends BaseModel<BadgeState> {
  constructor(initialCount?: number) {
    super({ trackedCount: initialCount, isBumping: false });
  }

  syncCount(count: number | undefined, isMotionReduced: boolean): boolean {
    let startedBump = false;
    this.syncStateSilent((prev) => {
      if (prev.trackedCount === count) {
        return prev;
      }
      startedBump = !isMotionReduced;
      return { trackedCount: count, isBumping: startedBump ? true : prev.isBumping };
    });
    return startedBump;
  }

  clearBumping(): void {
    const state = this.getState();
    if (state.isBumping) {
      this.setState({ ...state, isBumping: false });
    }
  }
}
