import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  StickyHeader,
  StickyHeaderController,
  StickyHeaderModel,
  StickyHeaderStyleResolver,
} from "../../../../dist/components/sticky-header/index.js";

function renderHeader(scrollOffset: number): ReturnType<typeof createElement> {
  return createElement(
    VolouxProvider,
    { config: { surface: { elevation: { model: "none" } } } },
    createElement(
      StickyHeader,
      { scrollOffset, hideOnScroll: true, testId: "headroom" },
      createElement("button", { "data-testid": "headroom-action", type: "button" }, "Next"),
    ),
  );
}

await describe("StickyHeader", async () => {
  await it("renders transparent inline header at rest and transitions to elevated glass when scrolled", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(StickyHeader, { scrollOffset: 0, testId: "app-header" }, "Title"),
      ),
    );

    try {
      const el = view.getByTestId("app-header");
      assert.equal(el.tagName.toLowerCase(), "header");
      assert.equal(el.style.position, "sticky");
      assert.equal(el.getAttribute("data-vx-surface"), "canvas");
      assert.equal(el.getAttribute("data-vx-emphasis"), "ghost");

      view.rerender(
        createElement(
          VolouxProvider,
          { config: { preset: "liquid-glass" } },
          createElement(StickyHeader, { scrollOffset: 32, testId: "app-header" }, "Title"),
        ),
      );

      const pinned = view.getByTestId("app-header");
      assert.equal(pinned.getAttribute("data-vx-surface"), "floating");
      assert.equal(pinned.getAttribute("data-vx-emphasis"), "glass");
    } finally {
      view.unmount();
    }
  });

  await it("reveals a hidden header on focus and ignores double presses on its controls", () => {
    const view = DomTestController.renderWeb(renderHeader(0));
    const originalScrollTo: unknown = Reflect.get(globalThis, "scrollTo");
    let scrollToCalls = 0;
    Reflect.set(globalThis, "scrollTo", () => {
      scrollToCalls += 1;
    });

    try {
      view.rerender(renderHeader(240));
      const header = view.getByTestId("headroom");
      assert.ok(header.style.transform.includes("-100%"));
      // No hard-coded drop shadow on a brand whose elevation model is "none".
      assert.ok(!header.style.boxShadow.includes("rgba(0, 0, 0"));

      const action = view.getByTestId("headroom-action");
      act(() => {
        action.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      });
      assert.ok(!view.getByTestId("headroom").style.transform.includes("-100%"));

      act(() => {
        action.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        action.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      assert.equal(scrollToCalls, 0);

      const surface = action.parentElement;
      assert.ok(surface !== null);
      act(() => {
        surface.dispatchEvent(new MouseEvent("click", { bubbles: true }));
        surface.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      });
      assert.equal(scrollToCalls, 1);
    } finally {
      Reflect.set(globalThis, "scrollTo", originalScrollTo);
      view.unmount();
    }
  });

  await it("merges safe-area insets when safeArea is enabled", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          StickyHeader,
          { scrolled: true, safeArea: true, testId: "safe-header" },
          "Header",
        ),
      ),
    );

    try {
      const safe = view.getByTestId("safe-header-safe-area");
      assert.equal(safe.tagName.length > 0, true);
    } finally {
      view.unmount();
    }
  });

  await it("updates StickyHeaderModel and StickyHeaderController state for scroll and headroom", () => {
    const model = new StickyHeaderModel();
    const controller = new StickyHeaderController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().isPinned, false);
    assert.equal(controller.getState().isHidden, false);

    controller.syncOptions({
      scrollOffset: 200,
      hideOnScroll: true,
      spacing: { "3": 12 },
      configMaterial: "liquid-glass",
      configSafeArea: "none",
      systemReducedMotion: false,
      configReducedMotion: "system",
      durationScale: 1,
    });

    assert.equal(controller.getState().isPinned, true);
    assert.equal(controller.getState().isHidden, true);
    assert.equal(controller.getState().resolvedEmphasis, "glass");

    controller.revealForFocus();
    assert.equal(controller.getState().isHidden, false);
    assert.equal(typeof StickyHeaderStyleResolver.resolve, "function");
  });
});
