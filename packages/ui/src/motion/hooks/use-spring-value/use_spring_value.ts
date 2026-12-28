import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { defaultMotionProfiles } from "@voloux/ui/config";

import { MotionConfigContext } from "../../context/motion_config_context.js";
import { SpringSolverController } from "../../controllers/spring_solver_controller.js";
import { useReducedMotion } from "../use-reduced-motion/index.web.js";

import type { SpringConfig } from "../../types/spring_config.js";
import type { SpringState } from "../../types/spring_state.js";
import type { SpringValueOptions } from "../../types/spring_value_options.js";
import type { SpringValueResult } from "../../types/spring_value_result.js";

export function useSpringValue(options: SpringValueOptions): SpringValueResult {
  const frameMs = 16;
  const motionConfig = useContext(MotionConfigContext);
  const webReducedMotion = useReducedMotion({ systemOnly: true });
  const systemReducedMotion = motionConfig?.systemReducedMotion ?? webReducedMotion;

  const initialValue = options.initialValue ?? options.target;
  const initialVelocity = options.initialVelocity ?? 0;
  const tier = options.tier ?? "standard";
  const durationScale = motionConfig?.durationScale ?? 1;
  const reducedMotion = motionConfig?.reducedMotion ?? "system";
  const isReduced =
    reducedMotion === "instant" ||
    reducedMotion === "fade" ||
    systemReducedMotion ||
    durationScale <= 0;
  const immediate = (options.immediate ?? false) || isReduced;
  const notifyReactState = options.notifyReactState ?? true;

  const config: SpringConfig =
    options.config ?? motionConfig?.springs?.[tier] ?? defaultMotionProfiles.fluid.springs[tier];
  const { stiffness, damping, mass, restDelta, restSpeed } = config;

  const [targetOverride, setTargetOverride] = useState<
    { readonly base: number; readonly value: number } | undefined
  >(undefined);
  const activeTarget =
    targetOverride !== undefined && targetOverride.base === options.target
      ? targetOverride.value
      : options.target;

  const [springState, setSpringState] = useState<SpringState>(() => ({
    value: immediate ? activeTarget : initialValue,
    velocity: immediate ? 0 : initialVelocity,
    settled: immediate || (initialValue === activeTarget && initialVelocity === 0),
  }));

  if (
    immediate &&
    notifyReactState &&
    (!Object.is(springState.value, activeTarget) ||
      springState.velocity !== 0 ||
      !springState.settled)
  ) {
    setSpringState({ value: activeTarget, velocity: 0, settled: true });
  }

  const stateRef = useRef<SpringState>(springState);
  const onUpdateRef = useRef<((value: number, velocity: number) => void) | undefined>(
    options.onUpdate,
  );

  useEffect(() => {
    onUpdateRef.current = options.onUpdate;
  }, [options.onUpdate]);

  useEffect(() => {
    if (immediate) {
      stateRef.current = { value: activeTarget, velocity: 0, settled: true };
      onUpdateRef.current?.(activeTarget, 0);
      return undefined;
    }

    const activeConfig: SpringConfig = { stiffness, damping, mass, restDelta, restSpeed };
    const safeScale = durationScale > 0 ? durationScale : 1;

    let active = true;
    let lastTimestamp: number | undefined;
    let rafId: number | undefined;
    let timerId: ReturnType<typeof setTimeout> | undefined;

    const scheduleNext = (callback: (timestamp: number) => void): void => {
      if (typeof globalThis.requestAnimationFrame === "function") {
        rafId = globalThis.requestAnimationFrame((timestamp) => {
          rafId = undefined;
          callback(timestamp);
        });
      } else {
        timerId = setTimeout(() => {
          timerId = undefined;
          callback(typeof performance !== "undefined" ? performance.now() : Date.now());
        }, frameMs);
      }
    };

    const tick = (now: number): void => {
      if (!active) {
        return;
      }

      const rawDtSeconds =
        lastTimestamp === undefined
          ? frameMs / 1000
          : Math.max(0.001, (now - lastTimestamp) / 1000);
      lastTimestamp = now;
      const dtSeconds = rawDtSeconds / safeScale;

      const next = SpringSolverController.solveSpringStep(
        stateRef.current,
        activeTarget,
        activeConfig,
        dtSeconds,
      );
      stateRef.current = next;
      onUpdateRef.current?.(next.value, next.velocity);
      if (notifyReactState) {
        setSpringState(next);
      }

      if (!next.settled) {
        scheduleNext(tick);
      }
    };

    const current = stateRef.current;
    if (current.value !== activeTarget || current.velocity !== 0 || !current.settled) {
      scheduleNext(tick);
    }

    return () => {
      active = false;
      if (rafId !== undefined && typeof globalThis.cancelAnimationFrame === "function") {
        globalThis.cancelAnimationFrame(rafId);
      }
      if (timerId !== undefined) {
        clearTimeout(timerId);
      }
    };
  }, [
    activeTarget,
    damping,
    durationScale,
    frameMs,
    immediate,
    mass,
    notifyReactState,
    restDelta,
    restSpeed,
    stiffness,
  ]);

  const setTarget = useCallback(
    (nextTarget: number): void => {
      setTargetOverride({ base: options.target, value: nextTarget });
    },
    [options.target],
  );

  const jump = useCallback(
    (nextValue: number): void => {
      const jumped: SpringState = { value: nextValue, velocity: 0, settled: true };
      stateRef.current = jumped;
      onUpdateRef.current?.(nextValue, 0);
      setTargetOverride({ base: options.target, value: nextValue });
      if (notifyReactState) {
        setSpringState(jumped);
      }
    },
    [notifyReactState, options.target],
  );

  const value = immediate ? activeTarget : springState.value;
  const velocity = immediate ? 0 : springState.velocity;
  const settled = immediate ? true : springState.settled;

  return useMemo(
    () => ({ value, velocity, settled, setTarget, jump }),
    [value, velocity, settled, setTarget, jump],
  );
}
