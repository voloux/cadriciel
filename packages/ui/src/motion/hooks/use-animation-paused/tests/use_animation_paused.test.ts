import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useRef } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useAnimationPaused as useElectronAnimationPaused } from "../../../../../dist/motion/hooks/use-animation-paused/index.electron.js";
import { useAnimationPaused as useNativeAnimationPaused } from "../../../../../dist/motion/hooks/use-animation-paused/index.native.js";
import { useAnimationPaused } from "../../../../../dist/motion/hooks/use-animation-paused/index.web.js";

await describe("useAnimationPaused", async () => {
  await it("pauses when the host document is hidden and resumes on visibilitychange", () => {
    const capture = { value: false };

    function useVisibilityHarness(props: { readonly enabled?: boolean | undefined }): null {
      capture.value = useAnimationPaused(undefined, props.enabled);
      return null;
    }

    const tree = DomTestController.renderWeb(createElement(useVisibilityHarness));
    const originalHidden = Object.getOwnPropertyDescriptor(document, "hidden");
    try {
      assert.equal(capture.value, false);

      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
      assert.equal(capture.value, true);

      tree.rerender(createElement(useVisibilityHarness, { enabled: false }));
      assert.equal(capture.value, false);

      Object.defineProperty(document, "hidden", { configurable: true, value: false });
      tree.rerender(createElement(useVisibilityHarness, { enabled: true }));
      assert.equal(capture.value, false);
    } finally {
      if (originalHidden !== undefined) {
        Object.defineProperty(document, "hidden", originalHidden);
      } else {
        Reflect.deleteProperty(document, "hidden");
      }
      tree.unmount();
    }
  });

  await it("pauses when IntersectionObserver reports the target element is offscreen", () => {
    const capture = { value: false };
    let observerCallback:
      | ((entries: ReadonlyArray<{ readonly isIntersecting: boolean }>) => void)
      | undefined;
    let disconnected = false;

    class MockIntersectionObserver {
      constructor(
        callback: (entries: ReadonlyArray<{ readonly isIntersecting: boolean }>) => void,
      ) {
        observerCallback = callback;
      }

      observe(): void {
        // Tracked via callback invocation below.
      }

      disconnect(): void {
        disconnected = true;
      }
    }

    function useIntersectionHarness(): ReturnType<typeof createElement> {
      const targetRef = useRef<HTMLDivElement | null>(null);
      capture.value = useAnimationPaused(targetRef);
      return createElement("div", { ref: targetRef, "data-testid": "observed-target" }, "Shimmer");
    }

    const probeTree = DomTestController.renderWeb(createElement("div", null, "boot"));
    const originalObserver = Reflect.get(globalThis, "IntersectionObserver");
    try {
      Object.defineProperty(globalThis, "IntersectionObserver", {
        configurable: true,
        value: MockIntersectionObserver,
      });

      probeTree.rerender(createElement(useIntersectionHarness));
      assert.equal(capture.value, false);
      assert.ok(observerCallback !== undefined);

      act(() => {
        observerCallback?.([{ isIntersecting: false }]);
      });
      assert.equal(capture.value, true);

      act(() => {
        observerCallback?.([{ isIntersecting: true }]);
      });
      assert.equal(capture.value, false);
    } finally {
      probeTree.unmount();
      Object.defineProperty(globalThis, "IntersectionObserver", {
        configurable: true,
        value: originalObserver,
      });
    }

    assert.equal(disconnected, true);
  });

  await it("returns false on native and delegates on electron", () => {
    assert.equal(useNativeAnimationPaused(), false);
    assert.equal(useElectronAnimationPaused, useAnimationPaused);
  });
});
