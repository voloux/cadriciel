import { useCallback, useContext, useEffect, useMemo, useState } from "react";

import { MotionConfigContext } from "../context/motion-config-context.js";
import { useReducedMotion } from "./use-reduced-motion.web.js";

import type { CSSProperties } from "react";

import type { SlidingIndicatorOptions } from "../types/sliding-indicator-options.js";
import type { SlidingIndicatorResult } from "../types/sliding-indicator-result.js";

interface IndicatorRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface IndicatorState {
  readonly rect: IndicatorRect | null;
  readonly animate: boolean;
}

const MICRO_SPRING_TRANSITION =
  "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), width var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), height var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";

const HIDDEN_STATE: IndicatorState = { rect: null, animate: false };

function isHtmlElement(value: unknown): value is HTMLElement {
  return typeof HTMLElement !== "undefined" && value instanceof HTMLElement;
}

function isSameRect(a: IndicatorRect | null, b: IndicatorRect): boolean {
  return a !== null && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

export function useSlidingIndicator(options: SlidingIndicatorOptions): SlidingIndicatorResult {
  const { containerRef, activeElement, reducedMotion } = options;

  const motionConfig = useContext(MotionConfigContext);
  const systemReducedMotion = useReducedMotion();

  const durationScale = motionConfig?.durationScale ?? 1;
  const configReducedMotion = motionConfig?.reducedMotion ?? "system";
  const effectiveReduced =
    reducedMotion ??
    (configReducedMotion === "instant" ||
      configReducedMotion === "fade" ||
      systemReducedMotion ||
      durationScale <= 0);

  const [state, setState] = useState<IndicatorState>(HIDDEN_STATE);

  const measure = useCallback((): void => {
    const container = containerRef.current;
    if (!isHtmlElement(container) || !isHtmlElement(activeElement)) {
      setState(HIDDEN_STATE);
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeElement.getBoundingClientRect();
    const nextRect: IndicatorRect = {
      x: activeRect.left - containerRect.left - container.clientLeft + container.scrollLeft,
      y: activeRect.top - containerRect.top - container.clientTop + container.scrollTop,
      width: activeRect.width,
      height: activeRect.height,
    };

    // The observers below call this for every resize and every DOM/text mutation inside the
    // container; keeping the previous state object when the geometry is unchanged lets React
    // skip the re-render instead of re-rendering the host on each one.
    setState((prev) =>
      isSameRect(prev.rect, nextRect) ? prev : { rect: nextRect, animate: prev.rect !== null },
    );
  }, [activeElement, containerRef]);

  useEffect(() => {
    let rafId: number | undefined;
    let timerId: ReturnType<typeof setTimeout> | undefined;

    if (typeof globalThis.requestAnimationFrame === "function") {
      rafId = globalThis.requestAnimationFrame(() => {
        rafId = undefined;
        measure();
      });
    } else {
      timerId = setTimeout(() => {
        timerId = undefined;
        measure();
      }, 0);
    }

    let resizeObserver: ResizeObserver | undefined;
    let mutationObserver: MutationObserver | undefined;
    const container = containerRef.current;
    if (typeof ResizeObserver === "function") {
      resizeObserver = new ResizeObserver(() => {
        measure();
      });
      if (isHtmlElement(container)) {
        resizeObserver.observe(container);
        for (const child of container.children) {
          if (isHtmlElement(child)) {
            resizeObserver.observe(child);
          }
        }
      }
      if (isHtmlElement(activeElement)) {
        resizeObserver.observe(activeElement);
      }
    }

    if (typeof MutationObserver === "function" && isHtmlElement(container)) {
      mutationObserver = new MutationObserver(() => {
        measure();
      });
      mutationObserver.observe(container, { childList: true, subtree: true, characterData: true });
    }

    return () => {
      if (rafId !== undefined && typeof globalThis.cancelAnimationFrame === "function") {
        globalThis.cancelAnimationFrame(rafId);
      }
      if (timerId !== undefined) {
        clearTimeout(timerId);
      }
      resizeObserver?.disconnect();
      mutationObserver?.disconnect();
    };
  }, [activeElement, containerRef, measure]);

  const indicatorStyle = useMemo<CSSProperties>(() => {
    if (state.rect === null) {
      return { opacity: 0, pointerEvents: "none" };
    }

    return {
      transform: `translate3d(${String(state.rect.x)}px, ${String(state.rect.y)}px, 0)`,
      width: `${String(state.rect.width)}px`,
      height: `${String(state.rect.height)}px`,
      transition: state.animate && !effectiveReduced ? MICRO_SPRING_TRANSITION : "none",
    };
  }, [effectiveReduced, state.animate, state.rect]);

  return useMemo<SlidingIndicatorResult>(
    () => ({ ready: state.rect !== null, rect: state.rect, indicatorStyle, measure }),
    [indicatorStyle, measure, state.rect],
  );
}
