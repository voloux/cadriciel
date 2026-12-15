import { useMemo } from "react";

import type { PressMotionOptions } from "../types/press-motion-options.js";
import type { PressMotionResult } from "../types/press-motion-result.js";

const DEFAULT_PRESS_SCALE = 0.97;
const DEFAULT_PRESS_OPACITY = 0.92;
const DEFAULT_HOVER_LIFT = 2;

export function usePressMotion(options: PressMotionOptions): PressMotionResult {
  const { pressed } = options;
  const hovered = options.hovered ?? false;
  const disabled = options.disabled ?? false;
  const pressScale = options.pressScale ?? DEFAULT_PRESS_SCALE;
  const pressOpacity = options.pressOpacity ?? DEFAULT_PRESS_OPACITY;
  const hoverLift = options.hoverLift ?? DEFAULT_HOVER_LIFT;
  const reducedMotion = options.reducedMotion ?? false;

  return useMemo(() => {
    if (disabled) {
      return { scale: 1, opacity: 1, translateY: 0 };
    }

    if (pressed) {
      return { scale: reducedMotion ? 1 : pressScale, opacity: pressOpacity, translateY: 0 };
    }

    if (hovered && !reducedMotion) {
      return { scale: 1, opacity: 1, translateY: -hoverLift };
    }

    return { scale: 1, opacity: 1, translateY: 0 };
  }, [disabled, pressed, hovered, pressScale, pressOpacity, hoverLift, reducedMotion]);
}
