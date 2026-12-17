import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { MotionConfigContext } from "../../../../../dist/motion/context/motion_config_context.js";
import { usePresence } from "../../../../../dist/motion/hooks/use-presence/index.js";

import type { PresenceResult } from "../../../../../dist/motion/index.web.js";

await describe("usePresence", async () => {
  await it("manages mount/exit lifecycle with re-entry cancellation and non-browser sync", async () => {
    const capture: { value: PresenceResult | undefined } = { value: undefined };

    function usePresenceHarness(props: {
      readonly present: boolean;
      readonly forceAnimateInNonBrowser?: boolean | undefined;
      readonly exitDurationMs?: number | undefined;
      readonly reducedMotion?: boolean | undefined;
    }): null {
      capture.value = usePresence(props.present, {
        forceAnimateInNonBrowser: props.forceAnimateInNonBrowser,
        exitDurationMs: props.exitDurationMs,
        reducedMotion: props.reducedMotion,
      });
      return null;
    }

    // Non-browser synchronous unmount
    const syncTree = DomTestController.renderWeb(
      createElement(usePresenceHarness, { present: true }),
    );
    try {
      assert.ok(capture.value !== undefined);
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.phase, "entered");
      assert.equal(capture.value.dataAttributes["data-open"], "true");

      syncTree.rerender(createElement(usePresenceHarness, { present: false }));
      assert.equal(capture.value.isMounted, false);
      assert.equal(capture.value.phase, "exited");
    } finally {
      syncTree.unmount();
    }

    // Animated exit + mid-exit re-entry + onExitComplete
    const animTree = DomTestController.renderWeb(
      createElement(usePresenceHarness, {
        present: true,
        forceAnimateInNonBrowser: true,
        exitDurationMs: 40,
      }),
    );
    try {
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.phase, "entered");

      animTree.rerender(
        createElement(usePresenceHarness, {
          present: false,
          forceAnimateInNonBrowser: true,
          exitDurationMs: 40,
        }),
      );
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.phase, "exiting");
      assert.deepEqual(capture.value.exitingProps, {
        inert: true,
        style: { pointerEvents: "none" },
      });
      assert.equal(capture.value.dataAttributes["data-ending-style"], "true");

      // Re-entering mid-exit cancels unmount
      animTree.rerender(
        createElement(usePresenceHarness, {
          present: true,
          forceAnimateInNonBrowser: true,
          exitDurationMs: 40,
        }),
      );
      assert.equal(capture.value.isMounted, true);
      assert.equal(capture.value.phase, "entering");
      assert.equal(capture.value.dataAttributes["data-starting-style"], "true");

      // Exit again and finish via onExitComplete
      animTree.rerender(
        createElement(usePresenceHarness, {
          present: false,
          forceAnimateInNonBrowser: true,
          exitDurationMs: 40,
        }),
      );
      assert.equal(capture.value.phase, "exiting");

      act(() => {
        capture.value?.onExitComplete();
      });
      assert.equal(capture.value.isMounted, false);
      assert.equal(capture.value.phase, "exited");

      // Timer-driven exit completion
      animTree.rerender(
        createElement(usePresenceHarness, {
          present: true,
          forceAnimateInNonBrowser: true,
          exitDurationMs: 25,
        }),
      );
      animTree.rerender(
        createElement(usePresenceHarness, {
          present: false,
          forceAnimateInNonBrowser: true,
          exitDurationMs: 25,
        }),
      );
      assert.equal(capture.value.phase, "exiting");
      await act(async () => {
        await new Promise((resolve) => {
          setTimeout(resolve, 60);
        });
      });
      assert.equal(capture.value.isMounted, false);
      assert.equal(capture.value.phase, "exited");
    } finally {
      animTree.unmount();
    }
  });

  await it("exits synchronously without animating when MotionConfigContext.systemReducedMotion is true", () => {
    const capture: { value: PresenceResult | undefined } = { value: undefined };

    function useReducedPresenceHarness(props: { readonly present: boolean }): null {
      capture.value = usePresence(props.present, {
        forceAnimateInNonBrowser: true,
        exitDurationMs: 100,
      });
      return null;
    }

    const tree = DomTestController.renderWeb(
      createElement(
        MotionConfigContext,
        { value: { systemReducedMotion: true } },
        createElement(useReducedPresenceHarness, { present: true }),
      ),
    );
    try {
      tree.rerender(
        createElement(
          MotionConfigContext,
          { value: { systemReducedMotion: true } },
          createElement(useReducedPresenceHarness, { present: false }),
        ),
      );

      assert.ok(capture.value !== undefined);
      assert.equal(capture.value.isMounted, false);
      assert.equal(capture.value.phase, "exited");
    } finally {
      tree.unmount();
    }
  });
});
