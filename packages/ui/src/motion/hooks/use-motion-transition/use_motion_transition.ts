import { useContext, useMemo } from "react";

import { defaultMotionProfiles } from "@voloux/ui/config";

import { MotionConfigContext } from "../../context/motion_config_context.js";
import { MotionTimingController } from "../../controllers/motion_timing_controller.js";
import { useReducedMotion } from "../use-reduced-motion/index.web.js";

import type { MotionTier } from "../../types/motion_tier.js";
import type { MotionTransitionResult } from "../../types/motion_transition_result.js";

export function useMotionTransition(tier: MotionTier = "standard"): MotionTransitionResult {
  const defaultEnterDurationMs = 220;
  const defaultExitDurationMs = 160;
  const defaultFastDurationMs = 120;
  const defaultBaseDurationMs = 180;

  const motionConfig = useContext(MotionConfigContext);
  const webReducedMotion = useReducedMotion({ systemOnly: true });
  const systemReducedMotion = motionConfig?.systemReducedMotion ?? webReducedMotion;

  const profile = motionConfig?.profile ?? "fluid";
  const profileConfig = defaultMotionProfiles[profile];
  const durationScale = motionConfig?.durationScale ?? profileConfig.durationScale;
  const reducedMotion = motionConfig?.reducedMotion ?? "system";
  const spring = motionConfig?.springs?.[tier] ?? profileConfig.springs[tier];
  const easing = motionConfig?.easing ?? profileConfig.easing;

  return useMemo<MotionTransitionResult>(() => {
    const formatCubicBezier = (tuple: readonly [number, number, number, number]): string =>
      `cubic-bezier(${String(tuple[0])}, ${String(tuple[1])}, ${String(tuple[2])}, ${String(tuple[3])})`;

    const timing = MotionTimingController.resolveMotionTiming({
      spring,
      tier,
      durationScale,
      reducedMotion,
      systemReducedMotion,
    });

    const isInstant = timing.mode === "instant";
    const reduced = timing.mode !== "spring";
    const safeScale = isInstant ? 0 : Math.max(0, durationScale);

    const enterDurationMs = isInstant ? 0 : Math.round(defaultEnterDurationMs * safeScale);
    const exitDurationMs = isInstant ? 0 : Math.round(defaultExitDurationMs * safeScale);
    const fastDurationMs = isInstant ? 0 : Math.round(defaultFastDurationMs * safeScale);
    const baseDurationMs = isInstant ? 0 : Math.round(defaultBaseDurationMs * safeScale);

    const enterEase = formatCubicBezier(easing.enter);
    const exitEase = formatCubicBezier(easing.exit);
    const standardEase = formatCubicBezier(easing.standard);

    const springTransition = (...props: readonly string[]): string | undefined => {
      if (props.length === 0 || isInstant) {
        return undefined;
      }

      return props
        .map((prop) => `${prop} ${String(timing.durationMs)}ms ${timing.cssTimingFunction}`)
        .join(", ");
    };

    const colorTransition = (...props: readonly string[]): string | undefined => {
      if (props.length === 0 || isInstant) {
        return undefined;
      }

      return props.map((prop) => `${prop} ${String(fastDurationMs)}ms ${standardEase}`).join(", ");
    };

    return {
      reduced,
      springDurationMs: timing.durationMs,
      springEase: timing.cssTimingFunction,
      enterDurationMs,
      exitDurationMs,
      fastDurationMs,
      baseDurationMs,
      enterEase,
      exitEase,
      standardEase,
      springTransition,
      colorTransition,
    };
  }, [
    defaultBaseDurationMs,
    defaultEnterDurationMs,
    defaultExitDurationMs,
    defaultFastDurationMs,
    durationScale,
    easing,
    reducedMotion,
    spring,
    systemReducedMotion,
    tier,
  ]);
}
