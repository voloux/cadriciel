import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, createRef } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useOverflowMeasure } from "../../../../dist/hooks/use-overflow-measure/index.js";

import type { RefObject } from "react";

type ResizeCallback = (
  entries: ReadonlyArray<{ readonly contentRect?: { readonly width?: number } }>,
) => void;

interface MockResizeObserverHandle {
  readonly triggerWidth: (width: number) => void;
  readonly getObserveCount: () => number;
  readonly getDisconnectCount: () => number;
  readonly restore: () => void;
}

function installMockResizeObserver(): MockResizeObserverHandle {
  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver");
  let activeCallback: ResizeCallback | undefined;
  let observeCount = 0;
  let disconnectCount = 0;

  class MockResizeObserver {
    constructor(callback: ResizeCallback) {
      activeCallback = callback;
    }

    observe(): void {
      observeCount += 1;
    }

    disconnect(): void {
      disconnectCount += 1;
    }
  }

  Object.defineProperty(globalThis, "ResizeObserver", {
    configurable: true,
    writable: true,
    value: MockResizeObserver,
  });

  return {
    triggerWidth: (width: number): void => {
      activeCallback?.([{ contentRect: { width } }]);
    },
    getObserveCount: (): number => observeCount,
    getDisconnectCount: (): number => disconnectCount,
    restore: (): void => {
      if (originalDescriptor !== undefined) {
        Object.defineProperty(globalThis, "ResizeObserver", originalDescriptor);
      } else {
        Reflect.deleteProperty(globalThis, "ResizeObserver");
      }
    },
  };
}

function useOverflowProbe(props: {
  readonly containerRef: RefObject<unknown>;
  readonly itemCount: number;
  readonly estimatedItemWidthPx?: number | undefined;
  readonly overflowButtonWidthPx?: number | undefined;
  readonly gapPx?: number | undefined;
  readonly enabled?: boolean | undefined;
  readonly onCapture: (visibleCount: number) => void;
}): null {
  const visibleCount = useOverflowMeasure({
    containerRef: props.containerRef,
    itemCount: props.itemCount,
    estimatedItemWidthPx: props.estimatedItemWidthPx,
    overflowButtonWidthPx: props.overflowButtonWidthPx,
    gapPx: props.gapPx,
    enabled: props.enabled,
  });
  props.onCapture(visibleCount);
  return null;
}

await describe("useOverflowMeasure", async () => {
  await it("splits visible vs overflow items as container shrinks and grows via ResizeObserver", async () => {
    const containerRef = createRef<unknown>();
    containerRef.current = { clientWidth: 700 };

    let visibleCount = -1;
    const onCapture = (count: number): void => {
      visibleCount = count;
    };

    const view = DomTestController.renderWeb(
      createElement(useOverflowProbe, {
        containerRef,
        itemCount: 6,
        estimatedItemWidthPx: 100,
        overflowButtonWidthPx: 40,
        gapPx: 10,
        enabled: false,
        onCapture,
      }),
    );

    const observerMock = installMockResizeObserver();
    try {
      view.rerender(
        createElement(useOverflowProbe, {
          containerRef,
          itemCount: 6,
          estimatedItemWidthPx: 100,
          overflowButtonWidthPx: 40,
          gapPx: 10,
          enabled: true,
          onCapture,
        }),
      );

      // Flush initial clientWidth microtask
      await act(async () => {
        await Promise.resolve();
      });
      // 6 * 100 + 5 * 10 = 650 <= 700 -> all 6 fit
      assert.equal(visibleCount, 6);
      assert.equal(observerMock.getObserveCount(), 1);

      // Shrink container to 380px: usable = 380 - 40 - 10 = 330; floor((330 + 10) / 110) = 3 visible, 3 overflow
      act(() => {
        observerMock.triggerWidth(380);
      });
      assert.equal(visibleCount, 3);

      // Shrink container to 80px: clamps at minimum 1 visible item
      act(() => {
        observerMock.triggerWidth(80);
      });
      assert.equal(visibleCount, 1);

      // Grow container back to 700px: all 6 items fit again with 0 overflow
      act(() => {
        observerMock.triggerWidth(700);
      });
      assert.equal(visibleCount, 6);
    } finally {
      view.unmount();
      assert.equal(observerMock.getDisconnectCount(), 1);
      observerMock.restore();
    }
  });

  await it("measures initial clientWidth overflow immediately and returns full itemCount when disabled", async () => {
    const containerRef = createRef<unknown>();
    containerRef.current = { clientWidth: 270 };

    let visibleCount = -1;
    const onCapture = (count: number): void => {
      visibleCount = count;
    };

    const view = DomTestController.renderWeb(
      createElement(useOverflowProbe, {
        containerRef,
        itemCount: 5,
        estimatedItemWidthPx: 100,
        overflowButtonWidthPx: 40,
        gapPx: 10,
        enabled: true,
        onCapture,
      }),
    );

    try {
      await act(async () => {
        await Promise.resolve();
      });
      // usable = 270 - 40 - 10 = 220; floor((220 + 10) / 110) = 2 visible, 3 overflow
      assert.equal(visibleCount, 2);

      // Disabling returns full itemCount without truncation
      view.rerender(
        createElement(useOverflowProbe, {
          containerRef,
          itemCount: 5,
          estimatedItemWidthPx: 100,
          overflowButtonWidthPx: 40,
          gapPx: 10,
          enabled: false,
          onCapture,
        }),
      );
      assert.equal(visibleCount, 5);
    } finally {
      view.unmount();
    }
  });
});
