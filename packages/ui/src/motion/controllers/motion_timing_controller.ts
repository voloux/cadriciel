import { defaultMotionProfiles } from "@voloux/ui/config";

import { SpringSolverController } from "./spring_solver_controller.js";

import type { MotionConfigContextValue } from "../types/motion_config_context_value.js";
import type { MotionTimingOptions } from "../types/motion_timing_options.js";
import type { ResolvedMotionTiming } from "../types/resolved_motion_timing.js";
import type { SpringConfig } from "../types/spring_config.js";

export class MotionTimingController {
  static readonly #DEFAULT_FADE_DURATION_MS = 150;
  static readonly #MAX_CACHE_ENTRIES = 256;
  static readonly #NON_BROWSER_DOM_PATTERN = /HappyDOM|jsdom/i;
  static readonly #REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";
  static readonly #timingCache = new Map<string, ResolvedMotionTiming>();

  static resolveMotionTiming(options: MotionTimingOptions = {}): ResolvedMotionTiming {
    const durationScale = options.durationScale ?? 1;
    const reducedMotion = options.reducedMotion ?? "system";
    const systemReducedMotion = options.systemReducedMotion ?? false;
    const tier = options.tier ?? "standard";
    const spring: SpringConfig = options.spring ?? defaultMotionProfiles.fluid.springs[tier];

    // The rest thresholds decide when the spring counts as settled, so they change the duration
    // and must be part of the key alongside the physical parameters.
    const cacheKey = [
      spring.stiffness,
      spring.damping,
      spring.mass,
      spring.restDelta,
      spring.restSpeed,
      durationScale,
      reducedMotion,
      systemReducedMotion,
    ]
      .map(String)
      .join(":");
    const cached = MotionTimingController.#timingCache.get(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    let resolved: ResolvedMotionTiming;

    if (durationScale <= 0 || reducedMotion === "instant") {
      resolved = { durationMs: 0, mode: "instant", cssTimingFunction: "linear" };
    } else if (reducedMotion === "fade" || systemReducedMotion) {
      resolved = {
        durationMs: Math.round(MotionTimingController.#DEFAULT_FADE_DURATION_MS * durationScale),
        mode: "fade",
        cssTimingFunction: "ease-out",
      };
    } else {
      const keyframes = SpringSolverController.computeSpringKeyframes(spring);
      resolved = {
        durationMs: Math.round(keyframes.durationMs * durationScale),
        mode: "spring",
        cssTimingFunction: keyframes.cssLinear,
      };
    }

    if (MotionTimingController.#timingCache.size >= MotionTimingController.#MAX_CACHE_ENTRIES) {
      const oldestKey = MotionTimingController.#timingCache.keys().next().value;
      if (oldestKey !== undefined) {
        MotionTimingController.#timingCache.delete(oldestKey);
      }
    }
    MotionTimingController.#timingCache.set(cacheKey, resolved);

    return resolved;
  }

  /** Whether the configuration itself asks for less motion, whatever the system prefers. */
  static isReducedByConfig(config: MotionConfigContextValue | null): boolean {
    return (
      config?.reducedMotion === "fade" ||
      config?.reducedMotion === "instant" ||
      (config?.durationScale ?? 1) <= 0
    );
  }

  static supportsCssMotion(): boolean {
    const ctor: unknown = Reflect.get(globalThis, "HTMLElement");
    if (typeof ctor !== "function") {
      return false;
    }

    const proto: unknown = Reflect.get(ctor, "prototype");
    if (typeof proto !== "object" || proto === null) {
      return false;
    }

    if (typeof Reflect.get(proto, "getAnimations") !== "function") {
      return false;
    }

    const nav: unknown = Reflect.get(globalThis, "navigator");
    if (typeof nav === "object" && nav !== null) {
      const userAgent: unknown = Reflect.get(nav, "userAgent");
      if (
        typeof userAgent === "string" &&
        MotionTimingController.#NON_BROWSER_DOM_PATTERN.test(userAgent)
      ) {
        return false;
      }
    }

    return true;
  }

  static subscribeSupportsCssMotion(): () => void {
    return (): void => undefined;
  }

  static getSupportsCssMotionServerSnapshot(): boolean {
    return false;
  }

  static getReducedMotionSnapshot(): boolean {
    if (typeof globalThis.matchMedia !== "function") {
      return false;
    }

    return globalThis.matchMedia(MotionTimingController.#REDUCED_MOTION_QUERY).matches;
  }

  static getReducedMotionServerSnapshot(): boolean {
    return false;
  }

  static subscribeReducedMotion(onStoreChange: () => void): () => void {
    if (typeof globalThis.matchMedia !== "function") {
      return (): void => undefined;
    }

    const mediaQuery = globalThis.matchMedia(MotionTimingController.#REDUCED_MOTION_QUERY);
    mediaQuery.addEventListener("change", onStoreChange);
    return (): void => {
      mediaQuery.removeEventListener("change", onStoreChange);
    };
  }

  resolveMotionTiming(options: MotionTimingOptions = {}): ResolvedMotionTiming {
    return MotionTimingController.resolveMotionTiming(options);
  }

  supportsCssMotion(): boolean {
    return MotionTimingController.supportsCssMotion();
  }
}
