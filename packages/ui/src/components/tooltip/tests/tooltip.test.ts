import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { TooltipGroupController } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Tooltip,
  TooltipController,
  TooltipModel,
  TooltipOriginStyleResolver,
  sharedTooltipGroup,
} from "../../../../dist/components/tooltip/index.js";

await describe("Tooltip", async () => {
  await it("renders tooltip in tooltip z-layer with role=tooltip on hover and closes on leave/Escape", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Tooltip,
          { content: "Copy link", placement: "top", delayMs: 0, testId: "copy-tip" },
          createElement("button", { type: "button" }, "Copy"),
        ),
      ),
    );

    try {
      const host = tree.getByTestId("copy-tip");
      assert.equal(document.body.querySelector('[data-testid="copy-tip-content"]'), null);

      DomTestController.dispatchPointer(host, "pointerover");
      const content = document.body.querySelector<HTMLElement>('[data-testid="copy-tip-content"]');
      assert.ok(content !== null);
      assert.equal(content.getAttribute("role"), "tooltip");
      assert.ok(content.textContent.includes("Copy link"));
      assert.equal(host.getAttribute("aria-describedby"), content.id);

      const layer = document.body.querySelector<HTMLElement>('[data-testid="copy-tip-layer"]');
      assert.ok(layer !== null);
      assert.equal(layer.style.zIndex, "700");

      DomTestController.dispatchKey(host, "Escape");
      assert.equal(document.body.querySelector('[data-testid="copy-tip-content"]'), null);

      DomTestController.dispatchPointer(host, "pointerover");
      assert.ok(document.body.querySelector('[data-testid="copy-tip-content"]') !== null);
      DomTestController.dispatchPointer(host, "pointerout");
      assert.equal(document.body.querySelector('[data-testid="copy-tip-content"]'), null);
    } finally {
      tree.unmount();
    }
  });

  await it("supports controlled open state and SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Tooltip,
          { open: true, content: "Keyboard shortcut", placement: "bottom" },
          createElement("span", null, "Help"),
        ),
      ),
    );
    assert.ok(html.includes('role="tooltip"'));
    assert.ok(html.includes("Keyboard shortcut"));
  });

  await it("dismisses a pointer-opened tooltip on Escape when focus is outside it", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Tooltip,
          { content: "Archive", delayMs: 0, testId: "esc-tip" },
          createElement("button", { type: "button" }, "Archive"),
        ),
      ),
    );

    try {
      DomTestController.dispatchPointer(tree.getByTestId("esc-tip"), "pointerover");
      assert.ok(document.body.querySelector('[data-testid="esc-tip-content"]') !== null);

      DomTestController.dispatchKey(document.body, "Escape");
      assert.equal(document.body.querySelector('[data-testid="esc-tip-content"]'), null);
    } finally {
      tree.unmount();
    }
  });

  await it("uses shared TooltipGroupController and manages disclosure via TooltipModel and TooltipController", () => {
    assert.ok(sharedTooltipGroup instanceof TooltipGroupController);
    const model = new TooltipModel(false);
    const controller = new TooltipController(model);
    controller.syncOptions({ tooltipId: "tip-1", disabled: false, delayMs: 0 });

    controller.handleEnter();
    assert.equal(controller.isTooltipOpen(), true);
    controller.handleLeave();
    assert.equal(controller.isTooltipOpen(), false);
    assert.equal(
      TooltipOriginStyleResolver.resolve({ placement: "top", isRtl: false }),
      "bottom center",
    );
  });
});
