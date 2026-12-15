import { defaultMotionProfiles } from "@voloux/ui/config";

import { computeSpringKeyframes } from "./compute-spring-keyframes.js";

import type { MotionTimingOptions } from "../types/motion-timing-options.js";
import type { ResolvedMotionTiming } from "../types/resolved-motion-timing.js";

const DEFAULT_FADE_DURATION_MS = 150;
const MAX_CACHE_ENTRIES = 256;

const timingCache = new Map<string, ResolvedMotionTiming>();

export function resolveMotionTiming(options: MotionTimingOptions = {}): ResolvedMotionTiming {
  const durationScale = options.durationScale ?? 1;
  const reducedMotion = options.reducedMotion ?? "system";
  const systemReducedMotion = options.systemReducedMotion ?? false;
  const tier = options.tier ?? "standard";
  const spring = options.spring ?? defaultMotionProfiles.fluid.springs[tier];

  const cacheKey = `${String(spring.stiffness)}:${String(spring.damping)}:${String(spring.mass)}:${String(durationScale)}:${reducedMotion}:${String(systemReducedMotion)}`;
  const cached = timingCache.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }

  let resolved: ResolvedMotionTiming;

  if (durationScale <= 0 || reducedMotion === "instant") {
    resolved = { durationMs: 0, mode: "instant", cssTimingFunction: "linear" };
  } else if (reducedMotion === "fade" || systemReducedMotion) {
    resolved = {
      durationMs: Math.round(DEFAULT_FADE_DURATION_MS * durationScale),
      mode: "fade",
      cssTimingFunction: "ease-out",
    };
  } else {
    const keyframes = computeSpringKeyframes(spring);
    resolved = {
      durationMs: Math.round(keyframes.durationMs * durationScale),
      mode: "spring",
      cssTimingFunction: keyframes.cssLinear,
    };
  }

  if (timingCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = timingCache.keys().next().value;
    if (oldestKey !== undefined) {
      timingCache.delete(oldestKey);
    }
  }
  timingCache.set(cacheKey, resolved);

  return resolved;
}
