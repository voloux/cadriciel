import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useRef } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useSlidingIndicator as useElectronSlidingIndicator } from "../../../../../dist/motion/hooks/use-sliding-indicator/index.electron.js";
import { useSlidingIndicator as useNativeSlidingIndicator } from "../../../../../dist/motion/hooks/use-sliding-indicator/index.native.js";
import { useSlidingIndicator } from "../../../../../dist/motion/hooks/use-sliding-indicator/index.web.js";

import type { SlidingIndicatorResult } from "../../../../../dist/motion/index.web.js";

function makeRect(x: number, y: number, width: number, height: number): DOMRect {
  return {
    x,
    y,
    left: x,
    top: y,
    right: x + width,
    bottom: y + height,
    width,
    height,
    toJSON: (): Record<string, unknown> => ({ x, y, width, height }),
  };
}

await describe("useSlidingIndicator", async () => {
  await it("skips the re-render when re-measuring unchanged geometry", () => {
    const capture: { value: SlidingIndicatorResult | undefined } = { value: undefined };
    let childRenders = 0;

    function renderProbe(): null {
      childRenders += 1;
      return null;
    }

    function useStableIndicatorHarness(): ReturnType<typeof createElement> {
      const containerRef = useRef<HTMLDivElement | null>(null);
      const tabRef = useRef<HTMLButtonElement | null>(null);
      capture.value = useSlidingIndicator({ containerRef, activeElement: tabRef.current });
      return createElement(
        "div",
        { ref: containerRef, "data-testid": "stable-container" },
        createElement(
          "button",
          { ref: tabRef, type: "button", "data-testid": "stable-tab" },
          "Tab",
        ),
        createElement(renderProbe),
      );
    }

    const tree = DomTestController.renderWeb(createElement(useStableIndicatorHarness));
    try {
      const container = tree.getByTestId("stable-container");
      const tab = tree.getByTestId("stable-tab");
      container.getBoundingClientRect = (): DOMRect => makeRect(0, 0, 200, 40);
      tab.getBoundingClientRect = (): DOMRect => makeRect(20, 0, 60, 40);

      tree.rerender(createElement(useStableIndicatorHarness));
      act(() => {
        capture.value?.measure();
      });
      assert.deepEqual(capture.value?.rect, { x: 20, y: 0, width: 60, height: 40 });
      const measuredResult = capture.value;
      const childRendersAfterFirstMeasure = childRenders;

      // A resize/mutation callback that finds the same geometry keeps the same result object
      // and does not re-render the host's subtree
      act(() => {
        capture.value?.measure();
      });
      act(() => {
        capture.value?.measure();
      });
      assert.equal(capture.value, measuredResult);
      assert.equal(childRenders, childRendersAfterFirstMeasure);

      // A real move still updates, and animates because a previous rect exists
      tab.getBoundingClientRect = (): DOMRect => makeRect(100, 0, 60, 40);
      act(() => {
        capture.value?.measure();
      });
      assert.deepEqual(capture.value.rect, { x: 100, y: 0, width: 60, height: 40 });
      assert.notEqual(capture.value.indicatorStyle.transition, "none");
    } finally {
      tree.unmount();
    }
  });

  await it("measures active elements without initial fly-in", () => {
    const capture: { value: SlidingIndicatorResult | undefined } = { value: undefined };

    function useIndicatorHarness(props: {
      readonly activeIndex: number;
      readonly reducedMotion?: boolean | undefined;
    }): ReturnType<typeof createElement> {
      const containerRef = useRef<HTMLDivElement | null>(null);
      const tab0Ref = useRef<HTMLButtonElement | null>(null);
      const tab1Ref = useRef<HTMLButtonElement | null>(null);
      const activeElement = props.activeIndex === 0 ? tab0Ref.current : tab1Ref.current;

      capture.value = useSlidingIndicator({
        containerRef,
        activeElement,
        reducedMotion: props.reducedMotion,
      });

      return createElement(
        "div",
        { ref: containerRef, "data-testid": "tab-container" },
        createElement("button", { ref: tab0Ref, type: "button", "data-testid": "tab-0" }, "Tab 0"),
        createElement("button", { ref: tab1Ref, type: "button", "data-testid": "tab-1" }, "Tab 1"),
      );
    }

    const tree = DomTestController.renderWeb(
      createElement(useIndicatorHarness, { activeIndex: 0 }),
    );
    try {
      const container = tree.getByTestId("tab-container");
      const tab0 = tree.getByTestId("tab-0");
      const tab1 = tree.getByTestId("tab-1");

      container.getBoundingClientRect = (): DOMRect => makeRect(10, 20, 200, 40);
      Object.defineProperty(container, "scrollLeft", { configurable: true, value: 5 });
      tab0.getBoundingClientRect = (): DOMRect => makeRect(10, 20, 80, 40);
      tab1.getBoundingClientRect = (): DOMRect => makeRect(90, 20, 100, 40);

      // Rerender so refs are populated and measure first position
      tree.rerender(createElement(useIndicatorHarness, { activeIndex: 0 }));
      act(() => {
        capture.value?.measure();
      });

      const readTransition = (): string | undefined => capture.value?.indicatorStyle.transition;
      assert.ok(capture.value !== undefined);
      assert.equal(capture.value.ready, true);
      assert.deepEqual(capture.value.rect, { x: 5, y: 0, width: 80, height: 40 });
      assert.equal(capture.value.indicatorStyle.transform, "translate3d(5px, 0px, 0)");
      assert.equal(readTransition(), "none");

      // Second measurement activates micro-spring transition
      tree.rerender(createElement(useIndicatorHarness, { activeIndex: 1 }));
      act(() => {
        capture.value?.measure();
      });

      assert.deepEqual(capture.value.rect, { x: 85, y: 0, width: 100, height: 40 });
      assert.equal(capture.value.indicatorStyle.transform, "translate3d(85px, 0px, 0)");
      assert.ok(readTransition()?.includes("--vx-motion-spring-micro-duration") === true);

      // Reduced motion disables transition
      tree.rerender(createElement(useIndicatorHarness, { activeIndex: 1, reducedMotion: true }));
      assert.equal(readTransition(), "none");
    } finally {
      tree.unmount();
    }
  });

  await it("returns an inert unready result on native and delegates on electron", () => {
    const capture: { value: SlidingIndicatorResult | undefined } = { value: undefined };
    const electronCapture: { value: SlidingIndicatorResult | undefined } = { value: undefined };

    function usePlatformHarness(): null {
      const containerRef = useRef<HTMLDivElement | null>(null);
      capture.value = useNativeSlidingIndicator({ containerRef, activeElement: null });
      electronCapture.value = useElectronSlidingIndicator({ containerRef, activeElement: null });
      return null;
    }

    const tree = DomTestController.renderWeb(createElement(usePlatformHarness));
    try {
      assert.ok(capture.value !== undefined);
      assert.equal(capture.value.ready, false);
      assert.equal(capture.value.rect, null);
      assert.deepEqual(capture.value.indicatorStyle, {});
      capture.value.measure();

      assert.ok(electronCapture.value !== undefined);
      assert.equal(electronCapture.value.ready, false);
      assert.equal(electronCapture.value.rect, null);
      assert.equal(electronCapture.value.indicatorStyle.opacity, 0);
    } finally {
      tree.unmount();
    }
  });
});
