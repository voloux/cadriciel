import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { MotionView as ElectronMotionView } from "../../../../../dist/motion/components/motion-view/index.electron.js";
import {
  MotionView,
  MotionViewController,
  MotionViewModel,
} from "../../../../../dist/motion/components/motion-view/index.web.js";
import { MotionConfigContext } from "../../../../../dist/motion/context/motion_config_context.js";

await describe("MotionView", async () => {
  await it("renders MotionView with spring transitions, decoupled opacity, and reduced-motion fade degradation", () => {
    const ssrHtml = DomTestController.renderSsr(
      createElement(
        MotionView,
        { scale: 0.95, opacity: 0.8, translateY: -4, testID: "motion-ssr" },
        "Hello",
      ),
    );
    assert.ok(ssrHtml.includes('data-motion-mode="spring"'));
    assert.ok(ssrHtml.includes("translate3d(0px, -4px, 0) rotate(0deg) scale(0.95)"));
    assert.ok(ssrHtml.includes("linear("));
    assert.ok(ssrHtml.includes("opacity 160ms ease-out"));

    const tree = DomTestController.renderWeb(
      createElement(
        MotionView,
        { scale: 0.9, opacity: 0.75, reducedMotion: "fade", testID: "motion-fade" },
        "Fading",
      ),
    );
    try {
      const node = tree.getByTestId("motion-fade");
      assert.equal(node.getAttribute("data-motion-mode"), "fade");
      assert.equal(node.style.transform, "translate3d(0px, 0px, 0) rotate(0deg) scale(0.9)");
      assert.equal(node.style.opacity, "0.75");
      assert.equal(node.style.getPropertyValue("--vx-box-opacity"), "0.75");
      assert.ok(node.style.transition.includes("opacity 150ms ease-out"));
      assert.equal(node.style.transition.includes("transform"), false);

      tree.rerender(
        createElement(
          MotionView,
          { scale: 0.9, opacity: 0.75, reducedMotion: "instant", testID: "motion-fade" },
          "Instant",
        ),
      );
      assert.equal(node.getAttribute("data-motion-mode"), "instant");
      assert.equal(node.style.transition, "none");
      assert.ok(node.style.transform.includes("scale(0.9)"));
    } finally {
      tree.unmount();
    }
  });

  await it("inherits MotionConfigContext defaults in MotionView and preserves transform in fade mode", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        MotionConfigContext,
        {
          value: {
            durationScale: 0.5,
            reducedMotion: "fade",
            springs: {
              micro: { stiffness: 500, damping: 35, mass: 1 },
              standard: { stiffness: 320, damping: 28, mass: 1 },
            },
          },
        },
        createElement(
          MotionView,
          { translateX: 20, opacity: 0.8, testID: "ctx-fade" },
          "From context",
        ),
        createElement(
          MotionView,
          { tier: "micro", reducedMotion: "system", translateX: 12, testID: "ctx-override" },
          "Override reducedMotion",
        ),
      ),
    );

    try {
      const ctxFade = tree.getByTestId("ctx-fade");
      assert.equal(ctxFade.getAttribute("data-motion-mode"), "fade");
      assert.equal(ctxFade.style.transform, "translate3d(20px, 0px, 0) rotate(0deg) scale(1)");
      assert.equal(ctxFade.style.transition, "opacity 75ms ease-out");

      const ctxOverride = tree.getByTestId("ctx-override");
      assert.equal(ctxOverride.getAttribute("data-motion-mode"), "spring");
      assert.equal(ctxOverride.style.transform, "translate3d(12px, 0px, 0) rotate(0deg) scale(1)");
      assert.ok(ctxOverride.style.transition.includes("linear("));
      assert.ok(ctxOverride.style.transition.includes("opacity 80ms ease-out"));
    } finally {
      tree.unmount();
    }
  });

  await it("supports rotate, scaleX, scaleY, delayMs, and initial entrance on MotionView", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        MotionView,
        { rotate: 45, scaleX: 0.5, scaleY: 1.2, delayMs: 120, testID: "motion-extended" },
        "Extended",
      ),
    );

    try {
      const node = tree.getByTestId("motion-extended");
      assert.equal(
        node.style.transform,
        "translate3d(0px, 0px, 0) rotate(45deg) scale3d(0.5, 1.2, 1)",
      );
      assert.equal(node.style.transitionDelay, "120ms");

      tree.rerender(
        createElement(
          MotionView,
          {
            rotate: 90,
            scale: 1.1,
            scaleX: 0.8,
            delayMs: 120,
            reducedMotion: "instant",
            testID: "motion-extended",
          },
          "Instant",
        ),
      );
      assert.equal(
        node.style.transform,
        `translate3d(0px, 0px, 0) rotate(90deg) scale3d(${String(1.1 * 0.8)}, 1.1, 1)`,
      );
      assert.equal(node.style.transition, "none");
      assert.equal(node.style.transitionDelay, "");

      // Without any transform props, transform is omitted
      tree.rerender(createElement(MotionView, { opacity: 1, testID: "motion-extended" }, "Plain"));
      assert.equal(node.style.transform, "");
    } finally {
      tree.unmount();
    }

    // Verify initial entrance promotion in a real browser environment
    const rafCallbacks: Array<(timestamp: number) => void> = [];
    const probeTree = DomTestController.renderWeb(createElement("div", null, "boot"));
    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;
    const originalUserAgent = navigator.userAgent;

    try {
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0.0.0 Safari/537.36",
      });
      globalThis.requestAnimationFrame = (cb: (timestamp: number) => void): number => {
        rafCallbacks.push(cb);
        return rafCallbacks.length;
      };
      globalThis.cancelAnimationFrame = (): void => undefined;

      probeTree.rerender(
        createElement(
          MotionView,
          {
            initial: { opacity: 0, translateY: 16, scale: 0.9 },
            opacity: 1,
            translateY: 0,
            scale: 1,
            testID: "motion-initial",
          },
          "Enter",
        ),
      );

      const node = probeTree.getByTestId("motion-initial");
      assert.equal(node.style.opacity, "0");
      assert.equal(node.style.transform, "translate3d(0px, 16px, 0) rotate(0deg) scale(0.9)");
      assert.equal(node.style.transition, "none");

      act(() => {
        const cb = rafCallbacks.shift();
        cb?.(16);
      });

      assert.equal(node.style.opacity, "1");
      assert.equal(node.style.transform, "translate3d(0px, 0px, 0) rotate(0deg) scale(1)");
      assert.ok(node.style.transition.includes("linear("));
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value: originalUserAgent,
      });
      probeTree.unmount();
    }
  });

  await it("strips web-only styles, scales native springs, and tracks entered state via MotionViewController and MotionViewModel", () => {
    assert.equal(MotionViewController.cleanNativeStyle(undefined), undefined);
    const cleaned = MotionViewController.cleanNativeStyle({
      backgroundColor: "#ffffff",
      display: "grid",
      position: "fixed",
      overflow: "auto",
      borderStyle: "none",
      transform: "scale(1)",
      backdropFilter: "blur(8px)",
      padding: 12,
    });
    assert.deepEqual(cleaned, {
      backgroundColor: "#ffffff",
      overflow: "scroll",
      padding: 12,
      position: "absolute",
    });

    const scaled = MotionViewController.computeScaledSpring(
      { stiffness: 400, damping: 40, mass: 1 },
      2,
    );
    assert.deepEqual(scaled, { stiffness: 100, damping: 20, mass: 1 });

    const derived = MotionViewController.deriveState({
      props: { initial: { opacity: 0 }, opacity: 1 },
      motionConfig: null,
      systemReducedMotion: false,
      allowCssInitial: true,
      supportsCssMotion: true,
    });
    const model = new MotionViewModel({ ...derived, hasEntered: false });
    assert.equal(model.getState().hasEntered, false);
    model.markEntered();
    assert.equal(model.getState().hasEntered, true);
  });

  await it("renders Electron MotionView identically to Web MotionView", () => {
    const html = DomTestController.renderSsr(
      createElement(
        ElectronMotionView,
        { opacity: 0.9, translateX: 8, testID: "electron-motion" },
        "Desktop",
      ),
    );
    assert.ok(html.includes('data-testid="electron-motion"'));
    assert.ok(html.includes('data-motion-mode="spring"'));
    assert.ok(html.includes("translate3d(8px, 0px, 0) rotate(0deg) scale(1)"));
  });
});
