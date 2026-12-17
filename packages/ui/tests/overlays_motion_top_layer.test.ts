import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  GesturePhysicsController,
  OverlayStackController,
  TooltipGroupController,
} from "../dist/core/index.js";
import {
  SpringSolverController,
  useAnimationPaused,
  usePresence,
} from "../dist/motion/index.web.js";
import { BodyScrollLockController } from "../dist/shared/index.js";
import { RuntimeCssView } from "../dist/tokens/index.js";

await describe("3.4 & 3.5 Overlays, Top-Layer, LIFO Stack, Presence, Physics, and OS Media Compliance", async () => {
  await it("enforces strict LIFO overlay stack order", () => {
    OverlayStackController.clearForTests();
    const first = OverlayStackController.register({
      depth: 1,
      isModal: true,
      parentId: null,
      outsidePressMode: "consume",
    });
    const second = OverlayStackController.register({
      depth: 2,
      isModal: true,
      parentId: first,
      outsidePressMode: "consume",
    });

    try {
      assert.equal(OverlayStackController.isTopmost(first), false);
      assert.equal(OverlayStackController.isTopmost(second), true);
      assert.equal(OverlayStackController.getActiveCount(), 2);

      OverlayStackController.unregister(second);
      assert.equal(OverlayStackController.isTopmost(first), true);
    } finally {
      OverlayStackController.unregister(first);
      OverlayStackController.clearForTests();
    }
  });

  await it("warms up TooltipGroup and opens subsequent sibling tooltips in 0ms within grace window", () => {
    const group = new TooltipGroupController({ warmupDelayMs: 350, cooldownWindowMs: 300 });
    const first = group.enter("tip-1", 0);
    assert.equal(first.delayMs, 350);
    assert.equal(first.openImmediately, false);

    group.commitOpen("tip-1", 350);
    group.leave("tip-1", 400);

    const second = group.enter("tip-2", 550);
    assert.equal(second.delayMs, 0);
    assert.equal(second.openImmediately, true);

    group.leave("tip-2", 600);
    const afterCooldown = group.enter("tip-3", 1200);
    assert.equal(afterCooldown.delayMs, 350);
    assert.equal(afterCooldown.openImmediately, false);
  });

  await it("acquires and releases BodyScrollLockController with balanced ref-counting and restores styles", () => {
    const env = DomTestController.createDomEnv();
    try {
      env.document.body.style.overflow = "auto";
      const release1 = BodyScrollLockController.acquire();
      const release2 = BodyScrollLockController.acquire();
      assert.equal(BodyScrollLockController.getActiveLockCount(), 2);
      assert.equal(env.document.body.style.overflow, "hidden");
      assert.equal(env.document.body.style.overscrollBehavior, "none");

      release1();
      assert.equal(BodyScrollLockController.getActiveLockCount(), 1);
      assert.equal(env.document.body.style.overflow, "hidden");

      release2();
      assert.equal(BodyScrollLockController.getActiveLockCount(), 0);
      assert.equal(env.document.body.style.overflow, "auto");
    } finally {
      env.dispose();
    }
  });

  await it("keeps exiting elements mounted during usePresence and sets inert/pointer-events guards", () => {
    let latestPhase = "";
    let latestMounted = false;
    let latestInert = false;

    function usePresenceProbe(props: { readonly open: boolean }) {
      const presence = usePresence(props.open, {
        exitDurationMs: 120,
        forceAnimateInNonBrowser: true,
      });
      latestPhase = presence.phase;
      latestMounted = presence.isMounted;
      latestInert = presence.exitingProps.inert === true;
      return createElement("div", {
        "data-testid": "presence-node",
        "data-phase": presence.phase,
        style: presence.exitingProps.style,
      });
    }

    const tree = DomTestController.renderWeb(createElement(usePresenceProbe, { open: true }));
    try {
      assert.equal(latestMounted, true);
      assert.equal(latestPhase, "entered");

      tree.rerender(createElement(usePresenceProbe, { open: false }));
      assert.equal(latestMounted, true);
      assert.equal(latestPhase, "exiting");
      assert.equal(latestInert, true);
    } finally {
      tree.unmount();
    }
  });

  await it("integrates initial release velocity in SpringSolverController and applies rubber-band resistance", () => {
    const config = { stiffness: 320, damping: 28, mass: 1 };
    const zeroVelDur = SpringSolverController.computeSpringDuration(config, 0);
    const highVelKeyframes = SpringSolverController.computeSpringKeyframes(config, 10, 12);
    assert.ok(zeroVelDur > 0);
    assert.equal(highVelKeyframes.keyframes.length, 10);
    assert.equal(highVelKeyframes.keyframes.at(-1), 1);

    const damped = GesturePhysicsController.computeRubberBandOffset({
      overscrollDistance: 200,
      dimension: 100,
      resistance: 0.55,
    });
    assert.ok(damped > 0 && damped < 200);
  });

  await it("emits all four OS accessibility media queries and atomic theme-switch suppression in runtime CSS", () => {
    const css = RuntimeCssView.render();

    assert.ok(css.includes("prefers-reduced-motion: reduce"));
    assert.ok(css.includes("prefers-reduced-transparency: reduce"));
    assert.ok(css.includes("prefers-contrast: more"));
    assert.ok(css.includes("forced-colors: active"));
    assert.ok(css.includes("data-vx-theme-switching"));
    assert.ok(css.includes("hover: hover") && css.includes("pointer: fine"));
    assert.ok(css.includes("pointer: coarse"));
  });

  await it("pauses ambient animations via useAnimationPaused when document visibility changes", () => {
    let paused = false;
    function useAnimationProbe() {
      paused = useAnimationPaused(undefined, true);
      return createElement("div", { "data-paused": paused ? "true" : "false" });
    }

    const tree = DomTestController.renderWeb(createElement(useAnimationProbe));
    try {
      assert.equal(paused, false);
      act(() => {
        Object.defineProperty(tree.container.ownerDocument, "hidden", {
          configurable: true,
          value: true,
        });
        tree.container.ownerDocument.dispatchEvent(new Event("visibilitychange"));
      });
      assert.equal(paused, true);
    } finally {
      tree.unmount();
    }
  });
});
