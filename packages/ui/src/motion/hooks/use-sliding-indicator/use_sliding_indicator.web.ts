import { useCallback, useContext, useEffect, useMemo, useState } from "react";

import { MotionConfigContext } from "../../context/motion_config_context.js";
import { useReducedMotion } from "../use-reduced-motion/index.web.js";

import type { CSSProperties } from "react";

import type { SlidingIndicatorOptions } from "../../types/sliding_indicator_options.js";
import type { SlidingIndicatorResult } from "../../types/sliding_indicator_result.js";

export function useSlidingIndicator(options: SlidingIndicatorOptions): SlidingIndicatorResult {
  const { containerRef, activeElement, reducedMotion } = options;

  const microSpringTransition =
    "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), width var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease), height var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)";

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

  const [state, setState] = useState<{
    readonly rect: {
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
    } | null;
    readonly animate: boolean;
  }>({ rect: null, animate: false });

  const measure = useCallback((): void => {
    const container = containerRef.current;
    if (
      typeof HTMLElement === "undefined" ||
      !(container instanceof HTMLElement) ||
      !(activeElement instanceof HTMLElement)
    ) {
      setState((prev) =>
        prev.rect === null && !prev.animate ? prev : { rect: null, animate: false },
      );
      return;
    }

    const containerRect = container.getBoundingClientRect();
    const activeRect = activeElement.getBoundingClientRect();
    const nextRect = {
      x: activeRect.left - containerRect.left - container.clientLeft + container.scrollLeft,
      y: activeRect.top - containerRect.top - container.clientTop + container.scrollTop,
      width: activeRect.width,
      height: activeRect.height,
    };

    // The observers below call this for every resize and every DOM/text mutation inside the
    // container; keeping the previous state object when the geometry is unchanged lets React
    // skip the re-render instead of re-rendering the host on each one.
    setState((prev) => {
      if (
        prev.rect !== null &&
        prev.rect.x === nextRect.x &&
        prev.rect.y === nextRect.y &&
        prev.rect.width === nextRect.width &&
        prev.rect.height === nextRect.height
      ) {
        return prev;
      }
      return { rect: nextRect, animate: prev.rect !== null };
    });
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
    const isContainerElement =
      typeof HTMLElement !== "undefined" && container instanceof HTMLElement;
    const isActiveElement =
      typeof HTMLElement !== "undefined" && activeElement instanceof HTMLElement;
    if (typeof ResizeObserver === "function") {
      resizeObserver = new ResizeObserver(() => {
        measure();
      });
      if (isContainerElement) {
        resizeObserver.observe(container);
        for (const child of container.children) {
          if (child instanceof HTMLElement) {
            resizeObserver.observe(child);
          }
        }
      }
      if (isActiveElement) {
        resizeObserver.observe(activeElement);
      }
    }

    if (typeof MutationObserver === "function" && isContainerElement) {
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
      transition: state.animate && !effectiveReduced ? microSpringTransition : "none",
    };
  }, [effectiveReduced, microSpringTransition, state.animate, state.rect]);

  return useMemo<SlidingIndicatorResult>(
    () => ({ ready: state.rect !== null, rect: state.rect, indicatorStyle, measure }),
    [indicatorStyle, measure, state.rect],
  );
}
