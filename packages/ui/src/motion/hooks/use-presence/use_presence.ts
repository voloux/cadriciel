import { useCallback, useContext, useEffect, useMemo, useState } from "react";

import { MotionConfigContext } from "../../context/motion_config_context.js";
import { useReducedMotion } from "../use-reduced-motion/index.web.js";
import { useSupportsCssMotion } from "../use-supports-css-motion/index.js";

import type { PresenceOptions } from "../../types/presence_options.js";
import type { PresenceResult } from "../../types/presence_result.js";

export function usePresence(present: boolean, options?: PresenceOptions): PresenceResult {
  const defaultExitDurationMs = 160;
  const motionConfig = useContext(MotionConfigContext);
  const webReducedMotion = useReducedMotion({ systemOnly: true });
  const systemReducedMotion = motionConfig?.systemReducedMotion ?? webReducedMotion;

  const durationScale = motionConfig?.durationScale ?? 1;
  const configReducedMotion = motionConfig?.reducedMotion ?? "system";
  const effectiveReduced =
    options?.reducedMotion ??
    (configReducedMotion === "instant" ||
      (configReducedMotion === "system" && systemReducedMotion) ||
      durationScale <= 0);

  const baseExitMs = options?.exitDurationMs ?? defaultExitDurationMs;
  const exitMs = Math.max(0, Math.round(baseExitMs * durationScale));
  const supportsCssMotion = useSupportsCssMotion();
  const canAnimate =
    !effectiveReduced &&
    exitMs > 0 &&
    (supportsCssMotion || options?.forceAnimateInNonBrowser === true);
  const elementRef = options?.elementRef;

  const [state, setState] = useState<{
    readonly prevPresent: boolean;
    readonly phase: "entering" | "entered" | "exiting" | "exited";
  }>(() => ({ prevPresent: present, phase: present ? "entered" : "exited" }));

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
      let cancelled = false;
      const finishExit = (): void => {
        if (!cancelled) {
          setState((prev) => (prev.phase === "exiting" ? { ...prev, phase: "exited" } : prev));
        }
      };

      const element = elementRef?.current;
      if (typeof element === "object" && element !== null) {
        const getAnimationsFn: unknown = Reflect.get(element, "getAnimations");
        if (typeof getAnimationsFn === "function") {
          try {
            const rawAnimations: unknown = Reflect.apply(getAnimationsFn, element, []);
            if (Array.isArray(rawAnimations) && rawAnimations.length > 0) {
              const finishedPromises: Array<Promise<unknown>> = [];
              for (const anim of rawAnimations) {
                if (typeof anim === "object" && anim !== null) {
                  const finished: unknown = Reflect.get(anim, "finished");
                  if (finished instanceof Promise) {
                    finishedPromises.push(finished);
                  }
                }
              }
              if (finishedPromises.length > 0) {
                const waitForAnimations = async (): Promise<void> => {
                  await Promise.allSettled(finishedPromises);
                  finishExit();
                };
                void waitForAnimations();
              }
            }
          } catch {
            // Fall through to deterministic safety timer below.
          }
        }
      }

      const timerId = setTimeout(finishExit, exitMs);

      return () => {
        cancelled = true;
        clearTimeout(timerId);
      };
    }

    return undefined;
  }, [activePhase, elementRef, exitMs]);

  const onExitComplete = useCallback((): void => {
    setState((prev) => (prev.phase === "exiting" ? { ...prev, phase: "exited" } : prev));
  }, []);

  const isMounted = activePhase !== "exited";
  const isExiting = activePhase === "exiting";

  return useMemo<PresenceResult>(
    () => ({
      isMounted,
      phase: activePhase,
      onExitComplete,
      exitingProps: isExiting ? { inert: true, style: { pointerEvents: "none" } } : {},
      dataAttributes: {
        "data-open": activePhase === "entering" || activePhase === "entered" ? "true" : undefined,
        "data-starting-style": activePhase === "entering" ? "true" : undefined,
        "data-ending-style": activePhase === "exiting" ? "true" : undefined,
      },
    }),
    [activePhase, isExiting, isMounted, onExitComplete],
  );
}
