import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { SurfaceFrame, VolouxProvider } from "@voloux/ui/surface";

import {
  InteractiveSurface,
  InteractiveSurfaceController,
} from "../../../../../dist/surface/components/interactive-surface/index.web.js";

await describe("InteractiveSurface", async () => {
  await it("renders VolouxProvider, nested concentric SurfaceFrame, and InteractiveSurface on Web", () => {
    let pressCount = 0;
    let lastHover = false;

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" }, scheme: "dark", testID: "provider-root" },
        createElement(
          SurfaceFrame,
          { tier: "raised", emphasis: "glass", radius: 20, padding: 6, testID: "outer-frame" },
          createElement(
            SurfaceFrame,
            { tier: "base", emphasis: "soft", padding: 4, testID: "inner-frame" },
            createElement(
              InteractiveSurface,
              {
                tier: "raised",
                emphasis: "solid",
                tone: "brand",
                testID: "action-surface",
                accessibilityLabel: "Confirm",
                onPress: () => {
                  pressCount += 1;
                },
                onHoverChange: (hovered: boolean) => {
                  lastHover = hovered;
                },
              },
              "Confirm",
            ),
          ),
        ),
      ),
    );

    try {
      const provider = tree.getByTestId("provider-root");
      assert.equal(provider.getAttribute("data-vx-scheme"), "dark");
      assert.equal(provider.getAttribute("data-vx-preset"), "liquid-glass");

      const outer = tree.getByTestId("outer-frame");
      const inner = tree.getByTestId("inner-frame");
      assert.equal(outer.getAttribute("data-vx-radius"), "20");
      assert.equal(outer.getAttribute("data-vx-inner-radius"), "14");
      assert.equal(inner.getAttribute("data-vx-radius"), "14");
      assert.equal(inner.getAttribute("data-vx-inner-radius"), "10");

      const action = tree.getByTestId("action-surface");
      assert.equal(action.getAttribute("data-vx-state"), "rest");

      act(() => {
        action.dispatchEvent(new MouseEvent("pointerover", { bubbles: true, cancelable: true }));
      });
      assert.equal(lastHover, true);
      assert.equal(action.getAttribute("data-vx-state"), "hover");

      DomTestController.dispatchPointer(action, "pointerdown");
      assert.equal(action.getAttribute("data-vx-state"), "press");

      DomTestController.dispatchPointer(action, "pointerup");
      action.click();
      assert.equal(pressCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("supports multi-ripple cap, magnetic spring return, and haptics on InteractiveSurface", () => {
    const vibrateCalls: unknown[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            interaction: {
              press: { effect: "ripple" },
              hover: { magnetism: 0.6 },
              haptics: "standard",
            },
          },
          scheme: "light",
        },
        createElement(
          InteractiveSurface,
          { tier: "raised", emphasis: "solid", tone: "brand", testID: "ripple-btn" },
          "Press",
        ),
      ),
    );

    const originalVibrate = globalThis.navigator.vibrate;
    Object.defineProperty(globalThis.navigator, "vibrate", {
      configurable: true,
      writable: true,
      value: (pattern: unknown): boolean => {
        vibrateCalls.push(pattern);
        return true;
      },
    });

    try {
      const btn = tree.getByTestId("ripple-btn");

      assert.equal(
        btn.style.transition,
        "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
      );

      act(() => {
        btn.dispatchEvent(new MouseEvent("pointerover", { bubbles: true, cancelable: true }));
      });
      assert.equal(btn.style.transition, "transform 40ms linear");

      DomTestController.dispatchPointer(btn, "pointerdown");
      DomTestController.dispatchPointer(btn, "pointerdown");
      DomTestController.dispatchPointer(btn, "pointerdown");
      DomTestController.dispatchPointer(btn, "pointerdown");
      assert.equal(btn.querySelectorAll('[data-vx-ripple="true"]').length, 3);
      assert.equal(vibrateCalls.length, 4);

      act(() => {
        btn.dispatchEvent(new MouseEvent("pointerout", { bubbles: true, cancelable: true }));
      });
      assert.equal(
        btn.style.transition,
        "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
      );
    } finally {
      Object.defineProperty(globalThis.navigator, "vibrate", {
        configurable: true,
        writable: true,
        value: originalVibrate,
      });
      tree.unmount();
    }
  });

  await it("handles accessibleDisabled, loading, role ARIA attributes, and keyboard press state", () => {
    let blockedClicks = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" }, scheme: "light" },
        createElement(
          InteractiveSurface,
          {
            disabled: true,
            accessibleDisabled: true,
            testID: "a11y-disabled",
            onPress: () => {
              blockedClicks += 1;
            },
          },
          "Locked",
        ),
        createElement(
          InteractiveSurface,
          {
            loading: true,
            testID: "loading-surface",
            onPress: () => {
              blockedClicks += 1;
            },
          },
          "Loading",
        ),
        createElement(
          InteractiveSurface,
          { accessibilityRole: "tab", selected: true, testID: "tab-surface" },
          "Tab",
        ),
        createElement(
          InteractiveSurface,
          { accessibilityRole: "switch", selected: true, testID: "switch-surface" },
          "Switch",
        ),
      ),
    );

    try {
      const a11yDisabled = tree.getByTestId("a11y-disabled");
      assert.equal(a11yDisabled.hasAttribute("disabled"), false);
      assert.equal(a11yDisabled.getAttribute("aria-disabled"), "true");
      assert.equal(a11yDisabled.getAttribute("data-vx-state"), "disabled");
      a11yDisabled.click();

      const loading = tree.getByTestId("loading-surface");
      assert.equal(loading.getAttribute("aria-busy"), "true");
      assert.equal(loading.getAttribute("aria-disabled"), "true");
      assert.equal(loading.getAttribute("data-vx-state"), "loading");
      loading.click();
      assert.equal(blockedClicks, 0);

      const tab = tree.getByTestId("tab-surface");
      assert.equal(tab.getAttribute("role"), "tab");
      assert.equal(tab.getAttribute("aria-selected"), "true");
      DomTestController.dispatchKey(tab, "Enter");
      assert.equal(tab.getAttribute("data-vx-state"), "press");
      act(() => {
        tab.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true }));
      });
      assert.equal(tab.getAttribute("data-vx-state"), "rest");

      const toggle = tree.getByTestId("switch-surface");
      assert.equal(toggle.getAttribute("role"), "switch");
      assert.equal(toggle.getAttribute("aria-checked"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("splits hoisted layout styles and derives interaction states via InteractiveSurfaceController", () => {
    assert.equal(
      InteractiveSurfaceController.deriveInteractionState(true, true, true, true),
      "disabled",
    );
    assert.equal(
      InteractiveSurfaceController.deriveInteractionState(false, true, true, true),
      "loading",
    );
    assert.equal(
      InteractiveSurfaceController.deriveInteractionState(false, false, true, true),
      "press",
    );
    assert.equal(
      InteractiveSurfaceController.deriveInteractionState(false, false, true, false),
      "hover",
    );
    assert.equal(
      InteractiveSurfaceController.deriveInteractionState(false, false, false, false),
      "rest",
    );

    const webSplit = InteractiveSurfaceController.splitWebStyles({
      width: "100%",
      flexGrow: 1,
      paddingLeft: 12,
      display: "flex",
      borderColor: undefined,
    });
    assert.equal(webSplit.hasWidth, true);
    assert.equal(webSplit.display, "flex");
    assert.deepEqual(webSplit.buttonLayout, { width: "100%", flexGrow: 1 });
    assert.deepEqual(webSplit.strippedFrameStyle, { paddingLeft: 12, display: "flex" });

    const frameStyle = InteractiveSurfaceController.buildFrameStyle(webSplit, "ripple");
    assert.ok(frameStyle !== undefined);
    assert.equal(frameStyle.width, "100%");
    assert.equal(frameStyle.overflow, "hidden");

    const nativeSplit = InteractiveSurfaceController.splitNativeStyles({
      alignSelf: "stretch",
      padding: 8,
    });
    assert.deepEqual(nativeSplit.pressableStyle, { alignSelf: "stretch" });
    assert.deepEqual(nativeSplit.frameStyle, { padding: 8 });
  });
});
