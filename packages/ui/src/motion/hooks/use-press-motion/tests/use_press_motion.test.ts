import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { usePressMotion } from "../../../../../dist/motion/hooks/use-press-motion/index.js";

import type {
  PressMotionOptions,
  PressMotionResult,
} from "../../../../../dist/motion/index.web.js";

await describe("usePressMotion", async () => {
  await it("computes press and hover motion respecting reducedMotion and disabled", () => {
    let latest: PressMotionResult | undefined;

    function usePressMotionHarness(props: PressMotionOptions): null {
      latest = usePressMotion(props);
      return null;
    }

    const tree = DomTestController.renderWeb(
      createElement(usePressMotionHarness, { pressed: true }),
    );
    try {
      assert.deepEqual(latest, { scale: 0.97, opacity: 0.92, translateY: 0 });

      tree.rerender(createElement(usePressMotionHarness, { pressed: true, reducedMotion: true }));
      assert.deepEqual(latest, { scale: 1, opacity: 0.92, translateY: 0 });

      tree.rerender(createElement(usePressMotionHarness, { pressed: false, hovered: true }));
      assert.deepEqual(latest, { scale: 1, opacity: 1, translateY: -2 });

      tree.rerender(
        createElement(usePressMotionHarness, { pressed: true, hovered: true, disabled: true }),
      );
      assert.deepEqual(latest, { scale: 1, opacity: 1, translateY: 0 });
    } finally {
      tree.unmount();
    }
  });

  await it("applies custom pressScale, pressOpacity, and hoverLift overrides", () => {
    let latest: PressMotionResult | undefined;

    function usePressMotionHarness(props: PressMotionOptions): null {
      latest = usePressMotion(props);
      return null;
    }

    const tree = DomTestController.renderWeb(
      createElement(usePressMotionHarness, {
        pressed: true,
        pressScale: 0.94,
        pressOpacity: 0.85,
        hoverLift: 4,
      }),
    );
    try {
      assert.deepEqual(latest, { scale: 0.94, opacity: 0.85, translateY: 0 });

      tree.rerender(
        createElement(usePressMotionHarness, {
          pressed: false,
          hovered: true,
          pressScale: 0.94,
          pressOpacity: 0.85,
          hoverLift: 4,
        }),
      );
      assert.deepEqual(latest, { scale: 1, opacity: 1, translateY: -4 });

      tree.rerender(
        createElement(usePressMotionHarness, {
          pressed: false,
          hovered: true,
          reducedMotion: true,
          hoverLift: 4,
        }),
      );
      assert.deepEqual(latest, { scale: 1, opacity: 1, translateY: 0 });
    } finally {
      tree.unmount();
    }
  });
});
