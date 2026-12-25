import { useCallback, useMemo, useRef, useState } from "react";

import { ViewportWindowController } from "@voloux/ui/core";

import { DomInteractionController } from "../../shared/controllers/dom_interaction_controller.js";
import { useActiveOptionScroll } from "../use-active-option-scroll/index.js";

import type { ScrollMetrics } from "@voloux/ui/primitives";

import type { OptionWindow } from "../../shared/types/option_window.js";
import type { OptionWindowInput } from "../../shared/types/option_window_input.js";

/** Renders long option lists only where they are in view, and keeps the active option there. */
export function useOptionWindow(input: OptionWindowInput): OptionWindow {
  const { activeIndex, activeOptionId, containerRef, count, gap, rowHeight, viewportHeight } =
    input;
  const longestPlainList = 50;
  const isWindowed = count > longestPlainList;
  const pitch = rowHeight + gap;
  const scrollNodeRef = useRef<unknown>(null);
  const [scrollTop, setScrollTop] = useState(0);

  const scrollRef = useCallback((node: unknown): void => {
    scrollNodeRef.current = node;
    if (node !== null) {
      // A list that opens again starts at the top.
      setScrollTop(0);
    }
  }, []);

  const handleScroll = useCallback((metrics: ScrollMetrics): void => {
    setScrollTop(metrics.offsetY);
  }, []);

  const scrollToOption = useCallback((): void => {
    const node = scrollNodeRef.current;
    if (!isWindowed || activeIndex < 0 || typeof node !== "object" || node === null) {
      return;
    }
    // In a low window the list is not as tall as it wants to be.
    const visibleHeight: unknown = Reflect.get(node, "clientHeight");
    const nextScrollTop = ViewportWindowController.resolveRevealOffset({
      index: activeIndex,
      itemHeight: pitch,
      viewportHeight:
        typeof visibleHeight === "number" && visibleHeight > 0 ? visibleHeight : viewportHeight,
      scrollTop,
    });
    setScrollTop(nextScrollTop);
    DomInteractionController.scrollToOffset(node, nextScrollTop);
  }, [activeIndex, isWindowed, pitch, scrollTop, viewportHeight]);

  useActiveOptionScroll({ activeOptionId, containerRef, scrollToOption });

  return useMemo(() => {
    if (!isWindowed) {
      return {
        indices: Array.from({ length: count }, (_unused, index) => index),
        isWindowed,
        spaceBefore: 0,
        spaceAfter: 0,
        scrollRef,
        onScroll: undefined,
      };
    }
    const { endIndex, items, startIndex } = ViewportWindowController.createVirtualWindow({
      totalCount: count,
      itemHeight: pitch,
      viewportHeight,
      scrollTop,
      overscan: 4,
    });
    return {
      indices: items.map((item) => item.index),
      isWindowed,
      spaceBefore: Math.max(0, startIndex * pitch - gap),
      spaceAfter: Math.max(0, (count - endIndex - 1) * pitch - gap),
      scrollRef,
      onScroll: handleScroll,
    };
  }, [count, gap, handleScroll, isWindowed, pitch, scrollRef, scrollTop, viewportHeight]);
}
