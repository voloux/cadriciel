import { useCallback, useContext, useEffect, useMemo, useState } from "react";

import { MotionConfigContext } from "../context/motion-config-context.js";
import { supportsCssMotion } from "../utils/supports-css-motion.js";
import { useReducedMotion } from "./use-reduced-motion.web.js";

import type { PresenceOptions } from "../types/presence-options.js";
import type { PresenceResult } from "../types/presence-result.js";

const DEFAULT_EXIT_DURATION_MS = 160;

type PresencePhase = "entering" | "entered" | "exiting" | "exited";

interface PresenceState {
  readonly prevPresent: boolean;
  readonly phase: PresencePhase;
}

export function usePresence(present: boolean, options?: PresenceOptions): PresenceResult {
  const motionConfig = useContext(MotionConfigContext);
  const webReducedMotion = useReducedMotion();
  const systemReducedMotion = motionConfig?.systemReducedMotion ?? webReducedMotion;

  const durationScale = motionConfig?.durationScale ?? 1;
  const configReducedMotion = motionConfig?.reducedMotion ?? "system";
  const effectiveReduced =
    options?.reducedMotion ??
    (configReducedMotion === "instant" ||
      (configReducedMotion === "system" && systemReducedMotion) ||
      durationScale <= 0);

  const baseExitMs = options?.exitDurationMs ?? DEFAULT_EXIT_DURATION_MS;
  const exitMs = Math.max(0, Math.round(baseExitMs * durationScale));
  const canAnimate =
    !effectiveReduced &&
    exitMs > 0 &&
    (supportsCssMotion() || options?.forceAnimateInNonBrowser === true);

  const [state, setState] = useState<PresenceState>(() => ({
    prevPresent: present,
    phase: present ? "entered" : "exited",
  }));

  let activePhase = state.phase;

  if (state.prevPresent !== present) {
    if (present) {
      activePhase = canAnimate ? "entering" : "entered";
    } else {
      activePhase = canAnimate ? "exiting" : "exited";
    }
    setState({ prevPresent: present, phase: activePhase });
  }

  useEffect(() => {
    if (activePhase === "entering") {
      if (typeof globalThis.requestAnimationFrame === "function") {
        const rafId = globalThis.requestAnimationFrame(() => {
          setState((prev) => (prev.phase === "entering" ? { ...prev, phase: "entered" } : prev));
        });
        return () => {
          if (typeof globalThis.cancelAnimationFrame === "function") {
            globalThis.cancelAnimationFrame(rafId);
          }
        };
      }

      const timerId = setTimeout(() => {
        setState((prev) => (prev.phase === "entering" ? { ...prev, phase: "entered" } : prev));
      }, 0);
      return () => {
        clearTimeout(timerId);
      };
    }

    if (activePhase === "exiting") {
      const timerId = setTimeout(() => {
        setState((prev) => (prev.phase === "exiting" ? { ...prev, phase: "exited" } : prev));
      }, exitMs);

      return () => {
        clearTimeout(timerId);
      };
    }

    return undefined;
  }, [activePhase, exitMs]);

  const onExitComplete = useCallback((): void => {
    setState((prev) => (prev.phase === "exiting" ? { ...prev, phase: "exited" } : prev));
  }, []);

  const isMounted = activePhase !== "exited";

  return useMemo<PresenceResult>(
    () => ({ isMounted, phase: activePhase, onExitComplete }),
    [activePhase, isMounted, onExitComplete],
  );
}
