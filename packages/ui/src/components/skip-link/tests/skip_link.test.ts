import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { InteractionController, InteractionModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  SkipLink,
  SkipLinkController,
  SkipLinkModel,
} from "../../../../dist/components/skip-link/index.js";

await describe("SkipLink", async () => {
  await it("defaults to #main, hides visually until focused, and reveals on focus", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SkipLink, { testId: "skip" }),
      ),
    );

    try {
      const link = view.getByTestId("skip");
      assert.equal(link.getAttribute("href"), "#main");
      assert.ok(link.textContent.includes("Skip to main content"));
      assert.equal(link.style.width, "1px");

      act(() => {
        link.focus();
      });
      assert.notEqual(link.style.width, "1px");

      act(() => {
        link.blur();
      });
      assert.equal(link.style.width, "1px");
    } finally {
      view.unmount();
    }
  });

  await it("supports custom targetId, label, and SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SkipLink, { targetId: "article-body", label: "Jump to article" }),
      ),
    );
    assert.ok(html.includes('href="#article-body"'));
    assert.ok(html.includes("Jump to article"));
  });

  await it("extends InteractionModel and InteractionController for focus visibility", () => {
    const model = new SkipLinkModel();
    const controller = new SkipLinkController(model);

    assert.ok(model instanceof InteractionModel);
    assert.ok(controller instanceof InteractionController);
    assert.equal(controller.getState().focused, false);

    controller.handleFocus();
    assert.equal(controller.getState().focused, true);

    controller.handleBlur();
    assert.equal(controller.getState().focused, false);
  });
});
