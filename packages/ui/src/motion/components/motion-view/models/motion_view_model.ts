import { BaseModel } from "../../../../core/mvc/index.js";

import type { MotionViewState } from "../types/motion_view_state.js";

export class MotionViewModel extends BaseModel<MotionViewState> {
  syncDerived(next: Omit<MotionViewState, "hasEntered">): void {
    this.syncStateSilent((prev) => {
      if (
        prev.shouldAnimateInitial === next.shouldAnimateInitial &&
        prev.resolvedDurationScale === next.resolvedDurationScale &&
        prev.timing.durationMs === next.timing.durationMs &&
        prev.timing.mode === next.timing.mode &&
        prev.timing.cssTimingFunction === next.timing.cssTimingFunction &&
        prev.resolvedSpring.stiffness === next.resolvedSpring.stiffness &&
        prev.resolvedSpring.damping === next.resolvedSpring.damping &&
        prev.resolvedSpring.mass === next.resolvedSpring.mass &&
        prev.resolvedSpring.restDelta === next.resolvedSpring.restDelta &&
        prev.resolvedSpring.restSpeed === next.resolvedSpring.restSpeed
      ) {
        return prev;
      }

      return {
        hasEntered: prev.hasEntered,
        shouldAnimateInitial: next.shouldAnimateInitial,
        timing: next.timing,
        resolvedSpring: next.resolvedSpring,
        resolvedDurationScale: next.resolvedDurationScale,
      };
    });
  }

  markEntered(): void {
    this.updateState((prev) => (prev.hasEntered ? prev : { ...prev, hasEntered: true }));
  }
}
