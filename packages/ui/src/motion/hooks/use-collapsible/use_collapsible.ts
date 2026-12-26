import { useContext, useEffect, useMemo, useState } from "react";

import { MotionConfigContext } from "../../context/motion_config_context.js";
import { useReducedMotion } from "../use-reduced-motion/index.web.js";
import { useSupportsCssMotion } from "../use-supports-css-motion/index.js";

import type { CSSProperties } from "react";

import type { CollapsibleOptions } from "../../types/collapsible_options.js";
import type { CollapsibleResult } from "../../types/collapsible_result.js";

export function useCollapsible(options: CollapsibleOptions): CollapsibleResult {
  const defaultCollapsibleDurationMs = 220;
  const { open, keepMounted = false, durationMs, forceAnimateInNonBrowser } = options;

  const motionConfig = useContext(MotionConfigContext);
  const webReducedMotion = useReducedMotion({ systemOnly: true });
  const systemReducedMotion = motionConfig?.systemReducedMotion ?? webReducedMotion;

  const durationScale = motionConfig?.durationScale ?? 1;
  const reducedMotion = motionConfig?.reducedMotion ?? "system";
  const isReduced =
    reducedMotion === "instant" ||
    (reducedMotion === "system" && systemReducedMotion) ||
    durationScale <= 0;

  const baseDurationMs = durationMs ?? defaultCollapsibleDurationMs;
  const effectiveDurationMs = isReduced
    ? 0
    : Math.max(0, Math.round(baseDurationMs * durationScale));
  const supportsCssMotion = useSupportsCssMotion();
  const canAnimate =
    !isReduced &&
    effectiveDurationMs > 0 &&
    (supportsCssMotion || forceAnimateInNonBrowser === true);

  const [state, setState] = useState<{
    readonly prevOpen: boolean;
    readonly phase: "closed" | "opening" | "growing" | "open" | "closing";
  }>(() => ({ prevOpen: open, phase: open ? "open" : "closed" }));

  let activePhase = state.phase;

  if (state.prevOpen !== open) {
    if (open) {
      activePhase = canAnimate ? "opening" : "open";
    } else {
      activePhase = canAnimate ? "closing" : "closed";
    }
    setState({ prevOpen: open, phase: activePhase });
  }

  useEffect(() => {
    if (activePhase === "opening") {
      let raf1: number | undefined;
      let raf2: number | undefined;
      let timerId: ReturnType<typeof setTimeout> | undefined;

      if (typeof globalThis.requestAnimationFrame === "function") {
        raf1 = globalThis.requestAnimationFrame(() => {
          raf1 = undefined;
          raf2 = globalThis.requestAnimationFrame(() => {
            raf2 = undefined;
            setState((prev) => (prev.phase === "opening" ? { ...prev, phase: "growing" } : prev));
          });
        });
      } else {
        timerId = setTimeout(() => {
          timerId = undefined;
          setState((prev) => (prev.phase === "opening" ? { ...prev, phase: "growing" } : prev));
        }, 0);
      }

      return () => {
        if (raf1 !== undefined && typeof globalThis.cancelAnimationFrame === "function") {
          globalThis.cancelAnimationFrame(raf1);
        }
        if (raf2 !== undefined && typeof globalThis.cancelAnimationFrame === "function") {
          globalThis.cancelAnimationFrame(raf2);
        }
        if (timerId !== undefined) {
          clearTimeout(timerId);
        }
      };
    }

    if (activePhase === "growing" || activePhase === "closing") {
      const settledPhase = activePhase === "growing" ? "open" : "closed";
      const timerId = setTimeout(() => {
        setState((prev) => (prev.phase === activePhase ? { ...prev, phase: settledPhase } : prev));
      }, effectiveDurationMs);

      return () => {
        clearTimeout(timerId);
      };
    }

    return undefined;
  }, [activePhase, effectiveDurationMs]);

  const isSettled = activePhase === "open";
  const isExpanded = isSettled || activePhase === "growing";
  const isMounted = keepMounted || activePhase !== "closed";
  // While closing, the content must stay visible and unclamped: `visibility` is not transitioned
  // and a zero max-height empties the grid track, so hiding here would end the collapse at once.
  const isHidden = activePhase === "closed" || activePhase === "opening";

  const containerStyle = useMemo<CSSProperties>(() => {
    const transition =
      canAnimate && effectiveDurationMs > 0
        ? `grid-template-rows ${String(effectiveDurationMs)}ms var(--vx-motion-ease-standard, ease-out), margin ${String(effectiveDurationMs)}ms var(--vx-motion-ease-standard, ease-out), opacity ${String(effectiveDurationMs)}ms ease-out`
        : "none";

    const style: CSSProperties = {
      display: "grid",
      gridTemplateRows: isExpanded ? "1fr" : "0fr",
      opacity: isExpanded ? 1 : 0,
      transition,
    };

    if (isHidden) {
      style.visibility = "hidden";
    }

    return style;
  }, [canAnimate, effectiveDurationMs, isExpanded, isHidden]);

  // Once nothing moves any more, shadows and focus rings may reach past the box.
  const innerStyle = useMemo<CSSProperties>(
    () => ({
      overflow: isSettled ? "visible" : "hidden",
      minWidth: 0,
      minHeight: 0,
      ...(isHidden ? { maxHeight: 0 } : {}),
    }),
    [isHidden, isSettled],
  );

  const dataAttributes = useMemo<Readonly<Record<string, string | undefined>>>(
    () => ({
      "data-vx-collapsible": "true",
      "data-open": isExpanded ? "true" : undefined,
      "data-starting-style": activePhase === "opening" ? "true" : undefined,
      "data-ending-style": activePhase === "closing" ? "true" : undefined,
    }),
    [activePhase, isExpanded],
  );

  return useMemo<CollapsibleResult>(
    () => ({ isMounted, isExpanded, isSettled, containerStyle, innerStyle, dataAttributes }),
    [containerStyle, dataAttributes, innerStyle, isExpanded, isMounted, isSettled],
  );
}
