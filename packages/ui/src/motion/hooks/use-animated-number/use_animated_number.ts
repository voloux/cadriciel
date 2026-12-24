import { useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { defaultMotionProfiles } from "@voloux/ui/config";

import { MotionConfigContext } from "../../context/motion_config_context.js";
import { SpringSolverController } from "../../controllers/spring_solver_controller.js";
import { useReducedMotion } from "../use-reduced-motion/index.web.js";

import type { AnimatedNumberOptions } from "../../types/animated_number_options.js";
import type { SpringConfig } from "../../types/spring_config.js";
import type { SpringState } from "../../types/spring_state.js";

export function useAnimatedNumber(target: number, options?: AnimatedNumberOptions): number {
  const defaultFrameSeconds = 1 / 60;
  const motionConfig = useContext(MotionConfigContext);
  const webReducedMotion = useReducedMotion({ systemOnly: true });
  const systemReducedMotion = motionConfig?.systemReducedMotion ?? webReducedMotion;

  const effectiveReducedMotion = options?.reducedMotion ?? motionConfig?.reducedMotion ?? "system";
  const durationScale = motionConfig?.durationScale ?? 1;
  const requestedDurationMs = options?.durationMs;
  const springConfig: SpringConfig =
    motionConfig?.springs?.standard ?? defaultMotionProfiles.fluid.springs.standard;
  const { stiffness, damping, mass, restDelta, restSpeed } = springConfig;

  const isReduced =
    effectiveReducedMotion === "instant" ||
    effectiveReducedMotion === "fade" ||
    systemReducedMotion;

  const hasRaf = useSyncExternalStore(
    SpringSolverController.subscribeRafNoop,
    SpringSolverController.getHasRafClientSnapshot,
    SpringSolverController.getHasRafServerSnapshot,
  );

  const isInstant =
    options?.disabled === true ||
    isReduced ||
    durationScale <= 0 ||
    requestedDurationMs === 0 ||
    !hasRaf;

  const [displayValue, setDisplayValue] = useState<number>(target);
  const stateRef = useRef<SpringState>({ value: target, velocity: 0, settled: true });

  if (isInstant && !Object.is(displayValue, target)) {
    setDisplayValue(target);
  }

  useEffect(() => {
    if (isInstant) {
      stateRef.current = { value: target, velocity: 0, settled: true };
      return undefined;
    }

    const current = stateRef.current;
    if (current.value === target && current.velocity === 0 && current.settled) {
      return undefined;
    }

    const activeConfig: SpringConfig = { stiffness, damping, mass, restDelta, restSpeed };
    const safeScale = durationScale > 0 ? durationScale : 1;
    const baseDurationMs =
      requestedDurationMs !== undefined && requestedDurationMs > 0
        ? SpringSolverController.computeSpringDuration(activeConfig)
        : 0;
    const durationRatio =
      requestedDurationMs !== undefined && requestedDurationMs > 0 && baseDurationMs > 0
        ? requestedDurationMs / baseDurationMs
        : 1;
    const effectiveScale = safeScale * durationRatio;

    let active = true;
    let rafId: number | undefined;
    let lastTimestamp: number | undefined;

    const step = (timestamp: number): void => {
      if (!active) {
        return;
      }

      if (!Number.isFinite(stateRef.current.value) || !Number.isFinite(target)) {
        stateRef.current = { value: target, velocity: 0, settled: true };
        setDisplayValue(target);
        rafId = undefined;
        return;
      }

      const rawDtSeconds =
        lastTimestamp === undefined
          ? defaultFrameSeconds
          : Math.max(0.001, (timestamp - lastTimestamp) / 1000);
      lastTimestamp = timestamp;

      const dtSeconds = rawDtSeconds / effectiveScale;
      const next = SpringSolverController.solveSpringStep(
        stateRef.current,
        target,
        activeConfig,
        dtSeconds,
      );
      stateRef.current = next;
      setDisplayValue(next.value);

      if (!next.settled) {
        rafId = globalThis.requestAnimationFrame(step);
      } else {
        rafId = undefined;
      }
    };

    rafId = globalThis.requestAnimationFrame(step);

    return () => {
      active = false;
      if (rafId !== undefined && typeof globalThis.cancelAnimationFrame === "function") {
        globalThis.cancelAnimationFrame(rafId);
      }
    };
  }, [
    damping,
    defaultFrameSeconds,
    durationScale,
    isInstant,
    mass,
    requestedDurationMs,
    restDelta,
    restSpeed,
    stiffness,
    target,
  ]);

  return isInstant ? target : displayValue;
}
