import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { InputModalityController } from "@voloux/ui/core";
import { SurfaceFrame, VolouxProvider } from "@voloux/ui/surface";
import { TokenCompilerController } from "@voloux/ui/tokens";

import {
  InteractiveSurface,
  InteractiveSurfaceController,
} from "../../../../../dist/surface/components/interactive-surface/index.web.js";

import type { ReactElement } from "react";

function nativeOuterStyle(style: object, isBlock?: boolean): Record<string, unknown> {
  return InteractiveSurfaceController.resolveNativeOuterStyle(
    InteractiveSurfaceController.splitNativeStyles(style),
    isBlock,
  );
}

function positionOf(style?: { readonly position: "absolute" }): string {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated" } },
      createElement(
        InteractiveSurface,
        { accessibilityLabel: "Close", expandHitTarget: true, style, testID: "close" },
        "x",
      ),
    ),
  );
  const button = tree.getByTestId("close");
  const { position } = button.style;
  assert.equal(button.getAttribute("data-vx-hit-expand"), "true");
  tree.unmount();
  return position;
}

await describe("InteractiveSurface", async () => {
  await it("keeps the larger press area on the button instead of the panel around it", () => {
    assert.equal(positionOf(), "relative");
    assert.equal(positionOf({ position: "absolute" }), "absolute");
  });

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

  await it("places the control in its parent's layout from the outer element and fills it with the frame", () => {
    const placed = InteractiveSurfaceController.splitWebStyles({
      marginTop: 8,
      position: "absolute",
      insetInlineEnd: 4,
      zIndex: 2,
      gridColumn: "span 2",
      order: 3,
      height: 40,
    });
    assert.deepEqual(placed.buttonLayout, {
      marginTop: 8,
      position: "absolute",
      insetInlineEnd: 4,
      zIndex: 2,
      gridColumn: "span 2",
      order: 3,
    });
    assert.deepEqual(placed.strippedFrameStyle, { height: 40 });

    // A hidden control neither shows nor takes presses, and one over the other edges fills them.
    const gone = {
      visibility: "hidden",
      pointerEvents: "none",
      display: "none",
      inset: 0,
    } as const;
    const covering = InteractiveSurfaceController.splitWebStyles({ ...gone, color: "red" });
    assert.deepEqual(covering.buttonLayout, gone);
    assert.deepEqual(covering.strippedFrameStyle, { color: "red" });
    assert.equal(InteractiveSurfaceController.canStretch({ inset: 0 }), true);
    assert.equal(InteractiveSurfaceController.canStretch({ left: 0, top: 0 }), false);
    const hidden = InteractiveSurfaceController.splitNativeStyles({ display: "none" });
    assert.equal(InteractiveSurfaceController.resolveNativeOuterStyle(hidden).display, "none");

    const grown = InteractiveSurfaceController.splitWebStyles({ flex: 1, height: "100%" });
    assert.deepEqual(grown.buttonLayout, { flex: 1, height: "100%" });
    assert.deepEqual(InteractiveSurfaceController.buildFrameStyle(grown, "tint"), {
      flexGrow: 1,
      height: "100%",
    });

    // A control that may get narrower than its label takes its frame along.
    const limited = InteractiveSurfaceController.splitWebStyles({ maxWidth: "100%" });
    assert.deepEqual(InteractiveSurfaceController.buildFrameStyle(limited, "tint"), {
      minWidth: 0,
    });
  });

  await it("ignores secondary buttons and does not carry a cancelled drag into the next activation", () => {
    let pressCount = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" }, scheme: "light" },
        createElement(
          InteractiveSurface,
          {
            testID: "surface",
            onPress: () => {
              pressCount += 1;
            },
          },
          "Open",
        ),
      ),
    );

    const fire = (type: string, init: MouseEventInit): void => {
      act(() => {
        tree
          .getByTestId("surface")
          .dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, ...init }));
      });
    };

    try {
      const surface = tree.getByTestId("surface");
      fire("pointerdown", { button: 2 });
      assert.notEqual(surface.getAttribute("data-vx-state"), "press");

      // Press, drag past the slop inside the element, and release: the pointer click is dropped.
      fire("pointerdown", { button: 0, clientX: 10, clientY: 10 });
      assert.equal(surface.getAttribute("data-vx-state"), "press");
      fire("pointermove", { clientX: 60, clientY: 10 });
      assert.notEqual(surface.getAttribute("data-vx-state"), "press");
      fire("click", { detail: 1 });
      assert.equal(pressCount, 0);

      // The same drag released outside never clicks, so keyboard activation must still work.
      fire("pointerdown", { button: 0, clientX: 10, clientY: 10 });
      fire("pointermove", { clientX: 60, clientY: 10 });
      fire("click", { detail: 0 });
      assert.equal(pressCount, 1);
      fire("click", { detail: 1 });
      assert.equal(pressCount, 2);
    } finally {
      tree.unmount();
    }
  });

  await it("leaves the presses, keys, and focus of a control inside of it to that control", () => {
    let pressCount = 0;
    const focusChanges: boolean[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          InteractiveSurface,
          {
            testID: "tile",
            onFocusChange: (isFocused: boolean) => {
              focusChanges.push(isFocused);
            },
            onPress: () => {
              pressCount += 1;
            },
          },
          createElement("span", { "data-testid": "text" }, "Plan "),
          createElement("a", { href: "#more", "data-testid": "more" }, "More"),
        ),
      ),
    );
    try {
      const link = tree.getByTestId("more");
      act(() => {
        link.focus();
        link.click();
      });
      DomTestController.dispatchKey(link, "Enter");
      act(() => {
        link.blur();
      });
      assert.equal(pressCount, 0);
      assert.equal(focusChanges.length, 0);

      act(() => {
        tree.getByTestId("text").click();
      });
      assert.equal(pressCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("shows the focus ring for keyboard focus but not for focus restored after a pointer", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" }, scheme: "light" },
        createElement(InteractiveSurface, { testID: "surface" }, "Open"),
      ),
    );
    try {
      const surface = tree.getByTestId("surface");
      InputModalityController.setModality("pointer");
      act(() => {
        surface.focus();
      });
      assert.equal(surface.getAttribute("data-focus-visible"), null);
      act(() => {
        surface.blur();
      });
      InputModalityController.setModality("keyboard");
      act(() => {
        surface.focus();
      });
      assert.equal(surface.getAttribute("data-focus-visible"), "true");
      const ring = surface.querySelector<HTMLElement>("[data-vx-surface]")?.style.boxShadow ?? "";
      const { light } = TokenCompilerController.compile(
        ConfigController.resolve({ preset: "elevated" }),
      );
      // The gap has the color of the page behind the surface, not of the surface itself.
      assert.ok(ring.includes(`0 0 0 2px ${light.canvas}`), ring);
      assert.ok(ring.includes(light.focusRing), ring);
    } finally {
      InputModalityController.resetForTests();
      tree.unmount();
    }
  });

  await it("keeps the keyboard on a surface that is disabled under it, until the focus leaves", () => {
    let presses = 0;
    const renderSurface = (disabled: boolean): ReactElement =>
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          InteractiveSurface,
          {
            disabled,
            onPress: () => {
              presses += 1;
            },
            testID: "zoom",
          },
          "+",
        ),
      );
    InputModalityController.resetForTests("keyboard");
    const tree = DomTestController.renderWeb(renderSurface(false));
    try {
      const surface = tree.getByTestId("zoom");
      act(() => {
        surface.focus();
      });
      tree.rerender(renderSurface(true));
      assert.equal(surface.hasAttribute("disabled"), false);
      assert.equal(surface.getAttribute("aria-disabled"), "true");
      act(() => {
        surface.click();
      });
      assert.equal(presses, 0);
      act(() => {
        surface.blur();
      });
      assert.equal(surface.hasAttribute("disabled"), true);

      tree.rerender(renderSurface(false));
      InputModalityController.setModality("pointer");
      act(() => {
        surface.focus();
      });
      tree.rerender(renderSurface(true));
      assert.equal(surface.hasAttribute("disabled"), true, "a click needs no focus");
    } finally {
      tree.unmount();
      InputModalityController.resetForTests();
    }
  });

  await it("is as wide as its content on React Native unless it is a block or has a width", () => {
    assert.deepEqual(nativeOuterStyle({ padding: 8 }), {
      display: "inline-flex",
      flexDirection: "column",
    });
    assert.deepEqual(nativeOuterStyle({ padding: 8 }, true), {
      display: "flex",
      flexDirection: "column",
    });
    assert.deepEqual(nativeOuterStyle({ display: "flex", width: 120 }), {
      width: 120,
      display: "flex",
      flexDirection: "column",
    });
  });
});
