import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { MotionConfigContext } from "../../../../../dist/motion/context/motion_config_context.js";
import { useCollapsible } from "../../../../../dist/motion/hooks/use-collapsible/index.js";

import type { CollapsibleResult } from "../../../../../dist/motion/index.web.js";

await describe("useCollapsible", async () => {
  await it("handles SSR, sync collapse, and double-rAF animated expand", async () => {
    const ssrHtml = DomTestController.renderSsr(
      createElement(() => {
        const result = useCollapsible({ open: true });
        return createElement("div", {
          "data-expanded": String(result.isExpanded),
          "data-rows": String(result.containerStyle.gridTemplateRows),
        });
      }),
    );
    assert.ok(ssrHtml.includes('data-expanded="true"'));
    assert.ok(ssrHtml.includes('data-rows="1fr"'));

    const capture: { value: CollapsibleResult | undefined } = { value: undefined };

    function useCollapsibleHarness(props: {
      readonly open: boolean;
      readonly keepMounted?: boolean | undefined;
      readonly durationMs?: number | undefined;
      readonly forceAnimateInNonBrowser?: boolean | undefined;
    }): null {
      capture.value = useCollapsible(props);
      return null;
    }

    // Non-browser synchronous behavior
    const syncTree = DomTestController.renderWeb(
      createElement(useCollapsibleHarness, { open: false }),
    );
    try {
      assert.ok(capture.value !== undefined);
      assert.equal(capture.value.isMounted, false);
      assert.equal(capture.value.isExpanded, false);

      syncTree.rerender(createElement(useCollapsibleHarness, { open: true }));
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.isExpanded, true);
      assert.equal(capture.value.isSettled, true);
      assert.equal(capture.value.containerStyle.gridTemplateRows, "1fr");

      syncTree.rerender(createElement(useCollapsibleHarness, { open: false, keepMounted: true }));
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.isExpanded, false);
      assert.equal(capture.value.containerStyle.gridTemplateRows, "0fr");
    } finally {
      syncTree.unmount();
    }

    // Animated double-rAF expand & timed collapse
    const rafCallbacks: Array<(timestamp: number) => void> = [];
    const animTree = DomTestController.renderWeb(
      createElement(useCollapsibleHarness, {
        open: false,
        durationMs: 30,
        forceAnimateInNonBrowser: true,
      }),
    );
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;

    try {
      globalThis.requestAnimationFrame = (cb: (timestamp: number) => void): number => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      };
      globalThis.cancelAnimationFrame = (): void => undefined;

      animTree.rerender(
        createElement(useCollapsibleHarness, {
          open: true,
          durationMs: 30,
          forceAnimateInNonBrowser: true,
        }),
      );
      // Mounted at 0fr before double-rAF completes
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.isExpanded, false);
      assert.equal(capture.value.containerStyle.gridTemplateRows, "0fr");
      assert.equal(rafCallbacks.length, 1);

      act(() => {
        const raf1 = rafCallbacks.shift();
        raf1?.(16);
      });
      assert.equal(capture.value.isExpanded, false);
      assert.equal(rafCallbacks.length, 1);

      act(() => {
        const raf2 = rafCallbacks.shift();
        raf2?.(32);
      });
      assert.equal(capture.value.isExpanded, true);
      assert.equal(capture.value.containerStyle.gridTemplateRows, "1fr");

      // The content is cut off for as long as it moves, and may reach past its box after that
      const readFold = (): readonly unknown[] => [
        capture.value?.isSettled,
        capture.value?.innerStyle.overflow,
      ];
      assert.deepEqual(readFold(), [false, "hidden"]);
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 65);
        });
      });
      assert.deepEqual(readFold(), [true, "visible"]);

      // Closing stays mounted until durationMs elapses
      animTree.rerender(
        createElement(useCollapsibleHarness, {
          open: false,
          durationMs: 30,
          forceAnimateInNonBrowser: true,
        }),
      );
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.isExpanded, false);
      assert.equal(capture.value.containerStyle.gridTemplateRows, "0fr");
      assert.deepEqual(readFold(), [false, "hidden"]);
      // ...and stays visible and unclamped meanwhile, so the collapse transition can be seen
      assert.equal(capture.value.containerStyle.opacity, 0);
      assert.equal(capture.value.containerStyle.visibility, undefined);
      assert.equal(capture.value.innerStyle.maxHeight, undefined);

      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 65);
        });
      });
      assert.equal(capture.value.isMounted, false);
      assert.equal(capture.value.containerStyle.visibility, "hidden");
      assert.equal(capture.value.innerStyle.maxHeight, 0);
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      animTree.unmount();
    }
  });

  await it("applies visibility hidden and maxHeight 0 on collapsed keepMounted panels", () => {
    const capture: { value: CollapsibleResult | undefined } = { value: undefined };

    function useCollapsibleHarness(props: { readonly open: boolean }): null {
      capture.value = useCollapsible({ open: props.open, keepMounted: true });
      return null;
    }

    const tree = DomTestController.renderWeb(createElement(useCollapsibleHarness, { open: false }));
    try {
      assert.ok(capture.value !== undefined);
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.isExpanded, false);
      assert.equal(capture.value.containerStyle.visibility, "hidden");
      assert.equal(capture.value.innerStyle.maxHeight, 0);

      tree.rerender(createElement(useCollapsibleHarness, { open: true }));
      assert.equal(capture.value.isExpanded, true);
      assert.equal(capture.value.containerStyle.visibility, undefined);
      assert.equal(capture.value.innerStyle.maxHeight, undefined);
    } finally {
      tree.unmount();
    }
  });

  await it("skips transition animation when MotionConfigContext specifies instant reducedMotion", () => {
    const capture: { value: CollapsibleResult | undefined } = { value: undefined };

    function useReducedCollapsibleHarness(props: { readonly open: boolean }): null {
      capture.value = useCollapsible({
        open: props.open,
        durationMs: 120,
        forceAnimateInNonBrowser: true,
      });
      return null;
    }

    const tree = DomTestController.renderWeb(
      createElement(
        MotionConfigContext,
        { value: { reducedMotion: "instant" } },
        createElement(useReducedCollapsibleHarness, { open: false }),
      ),
    );
    try {
      tree.rerender(
        createElement(
          MotionConfigContext,
          { value: { reducedMotion: "instant" } },
          createElement(useReducedCollapsibleHarness, { open: true }),
        ),
      );
      assert.ok(capture.value !== undefined);
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.isExpanded, true);
      assert.equal(capture.value.containerStyle.transition, "none");
    } finally {
      tree.unmount();
    }
  });
});
