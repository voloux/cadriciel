import { InputModalityController } from "@voloux/ui/core";

import type { InputModality } from "@voloux/ui/core";

import type { FocusRingVisibility } from "../types/focus_ring_visibility.js";

export class FocusVisibleModalityController {
  static attach(): () => void {
    return InputModalityController.attach();
  }

  static getModality(): InputModality {
    return InputModalityController.getModality();
  }

  static shouldShowFocusRing(visibility: FocusRingVisibility, target?: unknown): boolean {
    if (visibility === "always") {
      return true;
    }
    return InputModalityController.shouldShowFocusVisible(target);
  }

  attach(): () => void {
    return FocusVisibleModalityController.attach();
  }

  getModality(): InputModality {
    return FocusVisibleModalityController.getModality();
  }

  shouldShowFocusRing(visibility: FocusRingVisibility, target?: unknown): boolean {
    return FocusVisibleModalityController.shouldShowFocusRing(visibility, target);
  }
}
