import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { Icon } from "@voloux/ui/primitives";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  IconButton,
  IconButtonController,
  IconButtonModel,
  IconButtonRadiusStyleResolver,
} from "../../../../dist/components/icon-button/index.js";

import type { ReactElement } from "react";

function copyButton(tooltip: string): ReactElement {
  return createElement(
    VolouxProvider,
    null,
    createElement(IconButton, { ariaLabel: "Copy", icon: "copy", tooltip, testId: "copy" }),
  );
}

await describe("IconButton", async () => {
  await it("renders mandatory aria-label, swaps activeIcon, and reveals tooltip on focus", () => {
    let pressCount = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(IconButton, {
          ariaLabel: "Favorite item",
          icon: createElement(Icon, { name: "star", testId: "icon-rest" }),
          activeIcon: createElement(Icon, { name: "check-lg", testId: "icon-active" }),
          active: true,
          shape: "circle",
          tooltip: "Saved to favorites",
          testId: "fav-btn",
          onPress: () => {
            pressCount += 1;
          },
        }),
      ),
    );

    try {
      const btn = tree.getByTestId("fav-btn");
      assert.equal(btn.getAttribute("aria-label"), "Favorite item");
      assert.equal(btn.getAttribute("aria-pressed"), "true");
      assert.equal(tree.getByTestId("icon-active").getAttribute("data-vx-icon"), "check-lg");

      act(() => {
        btn.focus();
      });
      const tooltip = tree.container.querySelector('[role="tooltip"]');
      assert.ok(tooltip !== null);
      assert.equal(tooltip.textContent, "Saved to favorites");

      act(() => {
        btn.click();
      });
      assert.equal(pressCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("shows its tooltip until it is pressed, and again with a new text", () => {
    const tree = DomTestController.renderWeb(copyButton("Copy"));
    const shownText = (): string | undefined => tree.query('[role="tooltip"]')?.textContent;
    try {
      const copy = tree.getByTestId("copy");
      DomTestController.dispatchPointer(copy, "pointerover");
      assert.equal(shownText(), "Copy");
      act(() => {
        copy.dispatchEvent(
          new PointerEvent("pointerdown", { bubbles: true, pointerType: "mouse" }),
        );
        // The press leaves the focus on the button, which is no reason for a hint.
        copy.focus();
      });
      assert.equal(shownText(), undefined);
      tree.rerender(copyButton("Copied"));
      assert.equal(shownText(), "Copied");
      DomTestController.dispatchPointer(copy, "pointerout");
      assert.equal(shownText(), undefined, "although the button still has the focus");

      DomTestController.dispatchPointer(copy, "pointerover");
      assert.equal(shownText(), "Copied");
      DomTestController.dispatchKey(copy, "Escape");
      assert.equal(shownText(), undefined);
    } finally {
      tree.unmount();
    }
  });

  await it("renders squircle shape in SSR without browser globals", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" } },
        createElement(IconButton, {
          ariaLabel: "Search",
          icon: createElement(Icon, { name: "search" }),
          shape: "squircle",
          size: "sm",
        }),
      ),
    );
    assert.ok(html.includes('aria-label="Search"'));
  });

  await it("follows config.defaults.button.shape when no shape prop is given and stays focusable while loading", () => {
    const sharp = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { button: { shape: "sharp" } } } },
        createElement(IconButton, {
          ariaLabel: "Archive",
          icon: createElement(Icon, { name: "star" }),
        }),
      ),
    );
    assert.ok(sharp.includes('data-vx-radius="0"'));

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(IconButton, {
          ariaLabel: "Sync",
          icon: createElement(Icon, { name: "star" }),
          loading: true,
          testId: "sync-btn",
        }),
      ),
    );
    try {
      const btn = tree.getByTestId("sync-btn");
      assert.equal(btn.hasAttribute("disabled"), false);
      assert.equal(btn.getAttribute("aria-disabled"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("manages interaction states and icon sizing via IconButtonModel, IconButtonController, and IconButtonRadiusStyleResolver", () => {
    const model = new IconButtonModel({ disabled: false, loading: false, selected: false });
    const controller = new IconButtonController(model);

    assert.equal(IconButtonController.resolveIconSize("md"), 16);
    assert.equal(controller.resolveSurfaceState(), "rest");
    controller.syncExternal(false, false, true);
    assert.equal(controller.resolveSurfaceState(), "selected");
    controller.handlePressIn();
    assert.equal(controller.resolveSurfaceState(), "press");
    controller.syncExternal(false, true, true);
    assert.equal(controller.resolveSurfaceState(), "loading");
    assert.equal(controller.canTriggerPress(), false);
    assert.equal(typeof IconButtonRadiusStyleResolver.resolve, "function");
  });
});
