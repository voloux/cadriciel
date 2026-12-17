import { useMemo } from "react";

import type { PressMotionOptions } from "../../types/press_motion_options.js";
import type { PressMotionResult } from "../../types/press_motion_result.js";

export function usePressMotion(options: PressMotionOptions): PressMotionResult {
  const defaultPressScale = 0.97;
  const defaultPressOpacity = 0.92;
  const defaultHoverLift = 2;

  const { pressed } = options;
  const hovered = options.hovered ?? false;
  const disabled = options.disabled ?? false;
  const pressScale = options.pressScale ?? defaultPressScale;
  const pressOpacity = options.pressOpacity ?? defaultPressOpacity;
  const hoverLift = options.hoverLift ?? defaultHoverLift;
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
