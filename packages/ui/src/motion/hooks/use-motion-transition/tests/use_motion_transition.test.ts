import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { MotionConfigContext } from "../../../../../dist/motion/context/motion_config_context.js";
import { useMotionTransition } from "../../../../../dist/motion/hooks/use-motion-transition/index.js";

import type { MotionTransitionResult } from "../../../../../dist/motion/index.web.js";

await describe("useMotionTransition", async () => {
  await it("resolves spring and easing transitions", () => {
    let latest: MotionTransitionResult | undefined;

    function useTransitionHarness(): null {
      latest = useMotionTransition("micro");
      return null;
    }

    const tree = DomTestController.renderWeb(
      createElement(
        MotionConfigContext,
        { value: { profile: "snappy", durationScale: 0.85 } },
        createElement(useTransitionHarness),
      ),
    );
    try {
      assert.ok(latest !== undefined);
      assert.equal(latest.reduced, false);
      assert.ok(latest.springDurationMs > 0);
      assert.ok(latest.springEase.startsWith("linear("));
      assert.ok(latest.enterEase.startsWith("cubic-bezier("));
      assert.ok(latest.exitEase.startsWith("cubic-bezier("));
      assert.ok(latest.standardEase.startsWith("cubic-bezier("));
      assert.ok(latest.springTransition("transform")?.includes("transform ") === true);
      assert.ok(latest.colorTransition("background-color")?.includes("background-color ") === true);
      assert.equal(latest.springTransition(), undefined);

      tree.rerender(
        createElement(
          MotionConfigContext,
          { value: { reducedMotion: "instant" } },
          createElement(useTransitionHarness),
        ),
      );
      assert.equal(latest.reduced, true);
      assert.equal(latest.springDurationMs, 0);
      assert.equal(latest.springTransition("transform"), undefined);
      assert.equal(latest.colorTransition("color"), undefined);
    } finally {
      tree.unmount();
    }
  });

  await it("respects MotionConfigContext.systemReducedMotion", () => {
    let latest: MotionTransitionResult | undefined;

    function useReducedTransitionHarness(): null {
      latest = useMotionTransition("standard");
      return null;
    }

    const tree = DomTestController.renderWeb(
      createElement(
        MotionConfigContext,
        { value: { systemReducedMotion: true } },
        createElement(useReducedTransitionHarness),
      ),
    );
    try {
      assert.ok(latest !== undefined);
      assert.equal(latest.reduced, true);
      assert.equal(latest.springEase, "ease-out");
    } finally {
      tree.unmount();
    }
  });
});
