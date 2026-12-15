import { useContext, useMemo } from "react";

import { defaultMotionProfiles } from "@voloux/ui/config";

import { MotionConfigContext } from "../context/motion-config-context.js";
import { resolveMotionTiming } from "../utils/resolve-motion-timing.js";
import { useReducedMotion } from "./use-reduced-motion.web.js";

import type { MotionTier } from "../types/motion-tier.js";
import type { MotionTransitionResult } from "../types/motion-transition-result.js";

const DEFAULT_ENTER_DURATION_MS = 220;
const DEFAULT_EXIT_DURATION_MS = 160;
const DEFAULT_FAST_DURATION_MS = 120;
const DEFAULT_BASE_DURATION_MS = 180;

function formatCubicBezier(tuple: readonly [number, number, number, number]): string {
  return `cubic-bezier(${String(tuple[0])}, ${String(tuple[1])}, ${String(tuple[2])}, ${String(tuple[3])})`;
}

export function useMotionTransition(tier: MotionTier = "standard"): MotionTransitionResult {
  const motionConfig = useContext(MotionConfigContext);
  const webReducedMotion = useReducedMotion();
  const systemReducedMotion = motionConfig?.systemReducedMotion ?? webReducedMotion;

  const profile = motionConfig?.profile ?? "fluid";
  const profileConfig = defaultMotionProfiles[profile];
  const durationScale = motionConfig?.durationScale ?? profileConfig.durationScale;
  const reducedMotion = motionConfig?.reducedMotion ?? "system";
  const spring = motionConfig?.springs?.[tier] ?? profileConfig.springs[tier];
  const easing = motionConfig?.easing ?? profileConfig.easing;

  return useMemo<MotionTransitionResult>(() => {
    const timing = resolveMotionTiming({
      spring,
      tier,
      durationScale,
      reducedMotion,
      systemReducedMotion,
    });

    const isInstant = timing.mode === "instant";
    const reduced = timing.mode !== "spring";
    const safeScale = isInstant ? 0 : Math.max(0, durationScale);

    const enterDurationMs = isInstant ? 0 : Math.round(DEFAULT_ENTER_DURATION_MS * safeScale);
    const exitDurationMs = isInstant ? 0 : Math.round(DEFAULT_EXIT_DURATION_MS * safeScale);
    const fastDurationMs = isInstant ? 0 : Math.round(DEFAULT_FAST_DURATION_MS * safeScale);
    const baseDurationMs = isInstant ? 0 : Math.round(DEFAULT_BASE_DURATION_MS * safeScale);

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
  }, [durationScale, easing, reducedMotion, spring, systemReducedMotion, tier]);
}
