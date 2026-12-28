import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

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

import type { ReactElement } from "react";

function copyTooltip(content: string, closeOnPress = true): ReactElement {
  return createElement(
    VolouxProvider,
    null,
    createElement(
      Tooltip,
      { content, closeOnPress, delayMs: 0, testId: "tip" },
      createElement("button", { type: "button", "data-testid": "copy" }, "Copy"),
    ),
  );
}

function press(target: Element, pointerType = "mouse"): void {
  act(() => {
    target.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType }));
  });
}

/** The text of the tooltip that is on the page. */
function shownText(): string | undefined {
  return document.body.querySelector('[role="tooltip"]')?.textContent;
}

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

  await it("closes when the element is pressed, and answers with a new text", () => {
    const tree = DomTestController.renderWeb(copyTooltip("Copy"));
    try {
      const host = tree.getByTestId("tip");
      const button = tree.getByTestId("copy");
      DomTestController.dispatchPointer(host, "pointerover");
      press(button, "touch");
      assert.equal(shownText(), "Copy", "a finger rests on the element to read it");
      press(button);
      assert.equal(shownText(), undefined);
      tree.rerender(copyTooltip("Copied"));
      assert.equal(shownText(), "Copied");
      tree.rerender(copyTooltip("Copy"));
      assert.equal(shownText(), "Copy");

      DomTestController.dispatchKey(button, "Enter");
      assert.equal(shownText(), undefined);
      DomTestController.dispatchPointer(host, "pointerout");
      tree.rerender(copyTooltip("Copied"));
      assert.equal(shownText(), undefined, "the pointer has left");

      tree.rerender(copyTooltip("Copied", false));
      DomTestController.dispatchPointer(host, "pointerover");
      press(button);
      assert.equal(shownText(), "Copied", "`closeOnPress` is off");
    } finally {
      tree.unmount();
    }
  });

  await it("asks an app to close it once with each Escape", () => {
    const requests: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Tooltip,
          {
            content: "Help",
            open: true,
            onOpenChange: (_open, details) => {
              requests.push(details?.reason ?? "none");
            },
          },
          createElement("button", { type: "button", "data-testid": "help" }, "Help"),
        ),
      ),
    );
    try {
      DomTestController.dispatchKey(tree.getByTestId("help"), "Escape");
      assert.deepEqual(requests, ["escape-key"]);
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
