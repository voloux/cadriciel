import { useContext, useEffect, useMemo, useState } from "react";

import { MotionConfigContext } from "../context/motion-config-context.js";
import { supportsCssMotion } from "../utils/supports-css-motion.js";
import { useReducedMotion } from "./use-reduced-motion.web.js";

import type { CSSProperties } from "react";

import type { CollapsibleOptions } from "../types/collapsible-options.js";
import type { CollapsibleResult } from "../types/collapsible-result.js";

const DEFAULT_COLLAPSIBLE_DURATION_MS = 220;

type CollapsiblePhase = "closed" | "opening" | "open" | "closing";

interface CollapsibleState {
  readonly prevOpen: boolean;
  readonly phase: CollapsiblePhase;
}

export function useCollapsible(options: CollapsibleOptions): CollapsibleResult {
  const { open, keepMounted = false, durationMs, forceAnimateInNonBrowser } = options;

  const motionConfig = useContext(MotionConfigContext);
  const webReducedMotion = useReducedMotion();
  const systemReducedMotion = motionConfig?.systemReducedMotion ?? webReducedMotion;

  const durationScale = motionConfig?.durationScale ?? 1;
  const reducedMotion = motionConfig?.reducedMotion ?? "system";
  const isReduced =
    reducedMotion === "instant" ||
    (reducedMotion === "system" && systemReducedMotion) ||
    durationScale <= 0;

  const baseDurationMs = durationMs ?? DEFAULT_COLLAPSIBLE_DURATION_MS;
  const effectiveDurationMs = isReduced
    ? 0
    : Math.max(0, Math.round(baseDurationMs * durationScale));
  const canAnimate =
    !isReduced &&
    effectiveDurationMs > 0 &&
    (supportsCssMotion() || forceAnimateInNonBrowser === true);

  const [state, setState] = useState<CollapsibleState>(() => ({
    prevOpen: open,
    phase: open ? "open" : "closed",
  }));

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
            setState((prev) => (prev.phase === "opening" ? { ...prev, phase: "open" } : prev));
          });
        });
      } else {
        timerId = setTimeout(() => {
          timerId = undefined;
          setState((prev) => (prev.phase === "opening" ? { ...prev, phase: "open" } : prev));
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

    if (activePhase === "closing") {
      const timerId = setTimeout(() => {
        setState((prev) => (prev.phase === "closing" ? { ...prev, phase: "closed" } : prev));
      }, effectiveDurationMs);

      return () => {
        clearTimeout(timerId);
      };
    }

    return undefined;
  }, [activePhase, effectiveDurationMs]);

  const isExpanded = activePhase === "open";
  const isMounted = keepMounted || activePhase !== "closed";
  // While closing, the content must stay visible and unclamped: `visibility` is not transitioned
  // and a zero max-height empties the grid track, so hiding here would end the collapse at once.
  const isHidden = activePhase === "closed" || activePhase === "opening";

  const containerStyle = useMemo<CSSProperties>(() => {
    const transition =
      canAnimate && effectiveDurationMs > 0
        ? `grid-template-rows ${String(effectiveDurationMs)}ms var(--vx-motion-ease-standard, ease-out), opacity ${String(effectiveDurationMs)}ms ease-out`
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

  const innerStyle = useMemo<CSSProperties>(
    () =>
      isHidden
        ? { overflow: "hidden", minHeight: 0, maxHeight: 0 }
        : { overflow: "hidden", minHeight: 0 },
    [isHidden],
  );

  return useMemo<CollapsibleResult>(
    () => ({ isMounted, isExpanded, containerStyle, innerStyle }),
    [containerStyle, innerStyle, isExpanded, isMounted],
  );
}
