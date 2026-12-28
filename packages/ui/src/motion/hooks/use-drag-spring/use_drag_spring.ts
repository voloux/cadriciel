import { useCallback, useContext, useEffect, useMemo, useRef } from "react";

import { defaultMotionProfiles } from "@voloux/ui/config";

import { MotionConfigContext } from "../../context/motion_config_context.js";
import { SpringSolverController } from "../../controllers/spring_solver_controller.js";
import { useReducedMotion } from "../use-reduced-motion/index.web.js";

import type { DragSpringOptions } from "../../types/drag_spring_options.js";
import type { DragSpringResult } from "../../types/drag_spring_result.js";
import type { SpringConfig } from "../../types/spring_config.js";
import type { SpringState } from "../../types/spring_state.js";

export function useDragSpring(options: DragSpringOptions): DragSpringResult {
  const defaultVelocitySmoothing = 0.3;
  const frameMs = 16;

  const motionConfig = useContext(MotionConfigContext);
  const webReducedMotion = useReducedMotion({ systemOnly: true });
  const systemReducedMotion = motionConfig?.systemReducedMotion ?? webReducedMotion;

  const tier = options.tier ?? "standard";
  const durationScale = motionConfig?.durationScale ?? 1;
  const reducedMotion = motionConfig?.reducedMotion ?? "system";
  const isReduced =
    reducedMotion === "instant" ||
    reducedMotion === "fade" ||
    systemReducedMotion ||
    durationScale <= 0;

  const springConfig: SpringConfig =
    options.config ?? motionConfig?.springs?.[tier] ?? defaultMotionProfiles.fluid.springs[tier];
  const { stiffness, damping, mass, restDelta, restSpeed } = springConfig;
  const smoothing = options.velocitySmoothing ?? defaultVelocitySmoothing;

  const valueRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);
  const lastMoveTimeRef = useRef<number | undefined>(undefined);
  const activeRef = useRef<boolean>(false);
  const rafIdRef = useRef<number | undefined>(undefined);
  const timerIdRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const onUpdateRef = useRef<(value: number, velocity: number) => void>(options.onUpdate);
  const onSettleRef = useRef<(() => void) | undefined>(options.onSettle);

  useEffect(() => {
    onUpdateRef.current = options.onUpdate;
  }, [options.onUpdate]);

  useEffect(() => {
    onSettleRef.current = options.onSettle;
  }, [options.onSettle]);

  const cancel = useCallback((): void => {
    activeRef.current = false;
    if (rafIdRef.current !== undefined && typeof globalThis.cancelAnimationFrame === "function") {
      globalThis.cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = undefined;
    }
    if (timerIdRef.current !== undefined) {
      clearTimeout(timerIdRef.current);
      timerIdRef.current = undefined;
    }
  }, []);

  useEffect(
    () => () => {
      cancel();
    },
    [cancel],
  );

  const start = useCallback(
    (initialValue?: number): void => {
      cancel();
      if (initialValue !== undefined) {
        valueRef.current = initialValue;
      }
      velocityRef.current = 0;
      lastMoveTimeRef.current = typeof performance !== "undefined" ? performance.now() : Date.now();
    },
    [cancel],
  );

  const move = useCallback(
    (value: number, timestampMs?: number): void => {
      const now =
        timestampMs ?? (typeof performance !== "undefined" ? performance.now() : Date.now());
      const prevTime = lastMoveTimeRef.current;
      const dtMs = prevTime !== undefined ? now - prevTime : 0;

      if (dtMs > 0) {
        const instantVelocity = ((value - valueRef.current) / dtMs) * 1000;
        velocityRef.current = velocityRef.current * (1 - smoothing) + instantVelocity * smoothing;
      }

      valueRef.current = value;
      lastMoveTimeRef.current = now;
      onUpdateRef.current(value, velocityRef.current);
    },
    [smoothing],
  );

  const release = useCallback(
    (targetValue: number, velocityOverride?: number): void => {
      cancel();

      if (isReduced) {
        valueRef.current = targetValue;
        velocityRef.current = 0;
        onUpdateRef.current(targetValue, 0);
        onSettleRef.current?.();
        return;
      }

      const activeConfig: SpringConfig = { stiffness, damping, mass, restDelta, restSpeed };
      const safeScale = durationScale > 0 ? durationScale : 1;

      let state: SpringState = {
        value: valueRef.current,
        velocity: velocityOverride ?? velocityRef.current,
        settled: false,
      };
      let lastTimestamp: number | undefined;
      activeRef.current = true;

      const scheduleNext = (callback: (timestamp: number) => void): void => {
        if (typeof globalThis.requestAnimationFrame === "function") {
          rafIdRef.current = globalThis.requestAnimationFrame((timestamp) => {
            rafIdRef.current = undefined;
            callback(timestamp);
          });
        } else {
          timerIdRef.current = setTimeout(() => {
            timerIdRef.current = undefined;
            callback(typeof performance !== "undefined" ? performance.now() : Date.now());
          }, frameMs);
        }
      };

      const tick = (now: number): void => {
        if (!activeRef.current) {
          return;
        }

        const rawDtSeconds =
          lastTimestamp === undefined
            ? frameMs / 1000
            : Math.max(0.001, (now - lastTimestamp) / 1000);
        lastTimestamp = now;
        const dtSeconds = rawDtSeconds / safeScale;

        state = SpringSolverController.solveSpringStep(state, targetValue, activeConfig, dtSeconds);
        valueRef.current = state.value;
        velocityRef.current = state.velocity;
        onUpdateRef.current(state.value, state.velocity);

        if (state.settled) {
          activeRef.current = false;
          onSettleRef.current?.();
        } else {
          scheduleNext(tick);
        }
      };

      scheduleNext(tick);
    },
    [cancel, damping, durationScale, frameMs, isReduced, mass, restDelta, restSpeed, stiffness],
  );

  const getValue = useCallback((): number => valueRef.current, []);
  const getVelocity = useCallback((): number => velocityRef.current, []);

  return useMemo<DragSpringResult>(
    () => ({ start, move, release, cancel, getValue, getVelocity }),
    [cancel, getValue, getVelocity, move, release, start],
  );
}
