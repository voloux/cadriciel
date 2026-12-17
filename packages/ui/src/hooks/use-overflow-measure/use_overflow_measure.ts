import { useEffect, useState } from "react";

import type { RefObject } from "react";

/**
 * Observes a horizontal container via `ResizeObserver` and computes how many items fit within the
 * available width before overflowing into an overflow menu trigger.
 */
export function useOverflowMeasure(options: {
  readonly containerRef: RefObject<unknown>;
  readonly itemCount: number;
  readonly estimatedItemWidthPx?: number | undefined;
  readonly overflowButtonWidthPx?: number | undefined;
  readonly gapPx?: number | undefined;
  readonly enabled?: boolean | undefined;
}): number {
  const {
    containerRef,
    itemCount,
    estimatedItemWidthPx = 96,
    overflowButtonWidthPx = 44,
    gapPx = 8,
    enabled = true,
  } = options;
  const [visibleCount, setVisibleCount] = useState<number>(itemCount);

  useEffect(() => {
    if (!enabled || itemCount <= 1) {
      return undefined;
    }

    let cancelled = false;
    const computeFit = (availableWidth: number): void => {
      if (cancelled) {
        return;
      }
      if (availableWidth <= 0) {
        setVisibleCount(itemCount);
        return;
      }
      const totalNeeded = itemCount * estimatedItemWidthPx + Math.max(0, itemCount - 1) * gapPx;
      if (totalNeeded <= availableWidth) {
        setVisibleCount(itemCount);
        return;
      }
      const usableWidth = Math.max(0, availableWidth - overflowButtonWidthPx - gapPx);
      const fit = Math.max(
        1,
        Math.floor((usableWidth + gapPx) / Math.max(1, estimatedItemWidthPx + gapPx)),
      );
      setVisibleCount(Math.min(itemCount, fit));
    };

    const node = containerRef.current;
    if (typeof node !== "object" || node === null) {
      return undefined;
    }

    const clientWidth: unknown = Reflect.get(node, "clientWidth");
    if (typeof clientWidth === "number" && clientWidth > 0) {
      queueMicrotask(() => {
        computeFit(clientWidth);
      });
    }

    const resizeObserverCtor: unknown = Reflect.get(globalThis, "ResizeObserver");
    if (typeof resizeObserverCtor !== "function") {
      return (): void => {
        cancelled = true;
      };
    }

    const observer: unknown = Reflect.construct(resizeObserverCtor, [
      (entries: ReadonlyArray<{ readonly contentRect?: { readonly width?: number } }>): void => {
        const width = entries[0]?.contentRect?.width;
        if (typeof width === "number") {
          computeFit(width);
        }
      },
    ]);
    if (typeof observer === "object" && observer !== null) {
      const observeFn: unknown = Reflect.get(observer, "observe");
      const disconnectFn: unknown = Reflect.get(observer, "disconnect");
      if (typeof observeFn === "function") {
        Reflect.apply(observeFn, observer, [node]);
      }
      return (): void => {
        cancelled = true;
        if (typeof disconnectFn === "function") {
          Reflect.apply(disconnectFn, observer, []);
        }
      };
    }
    return (): void => {
      cancelled = true;
    };
  }, [containerRef, enabled, estimatedItemWidthPx, gapPx, itemCount, overflowButtonWidthPx]);

  return enabled ? Math.min(itemCount, visibleCount) : itemCount;
}
