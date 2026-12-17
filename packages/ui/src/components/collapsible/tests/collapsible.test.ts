import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Button } from "../../../../dist/components/button/index.js";
import {
  Collapsible,
  CollapsibleController,
  CollapsibleModel,
} from "../../../../dist/components/collapsible/index.js";

await describe("Collapsible", async () => {
  await it("toggles content visibility in uncontrolled mode and sets ARIA attributes", () => {
    const changes: boolean[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(
          Collapsible,
          {
            defaultOpen: false,
            onOpenChange: (nextOpen: boolean) => {
              changes.push(nextOpen);
            },
            trigger: "Release notes",
            testId: "notes",
          },
          "Added spring physics.",
        ),
      ),
    );

    try {
      const trigger = tree.getByTestId("notes-trigger");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
      assert.equal(tree.container.querySelector('[data-testid="notes-content"]'), null);

      act(() => {
        trigger.click();
      });

      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      const content = tree.getByTestId("notes-content");
      assert.ok(content.textContent.includes("Added spring physics."));
      assert.equal(trigger.getAttribute("aria-controls"), content.getAttribute("id"));
      assert.deepEqual(changes, [true]);

      act(() => {
        trigger.click();
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
      assert.equal(tree.container.querySelector('[data-testid="notes-content"]'), null);
      assert.deepEqual(changes, [true, false]);
    } finally {
      tree.unmount();
    }
  });

  await it("keeps content mounted when keepMounted is true and supports SSR", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Collapsible,
          { open: false, keepMounted: true, trigger: "Details", testId: "mounted" },
          "Hidden body",
        ),
      ),
    );

    try {
      const content = tree.getByTestId("mounted-content");
      assert.equal(content.getAttribute("aria-hidden"), "true");
      assert.equal(content.style.display, "grid");
      assert.equal(content.style.gridTemplateRows, "0fr");
      // Mounted-but-collapsed content is out of the tab order, not just clipped.
      assert.equal(content.style.visibility, "hidden");
      assert.ok(content.style.transition.includes("grid-template-rows"));
      assert.ok(content.textContent.includes("Hidden body"));
    } finally {
      tree.unmount();
    }

    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Collapsible, { defaultOpen: true, trigger: "Open section" }, "Visible SSR"),
      ),
    );
    assert.ok(html.includes("Open section"));
    assert.ok(html.includes("Visible SSR"));
    assert.ok(html.includes('aria-expanded="true"'));
  });

  await it("manages disclosure and interaction state via CollapsibleModel and CollapsibleController", () => {
    const model = new CollapsibleModel({ defaultOpen: false });
    const controller = new CollapsibleController(model);
    const changes: boolean[] = [];

    assert.equal(controller.getState().open, false);
    assert.equal(controller.resolveSurfaceState(), "rest");

    controller.handleHoverIn();
    assert.equal(controller.resolveSurfaceState(), "hover");

    controller.toggle((open) => changes.push(open));
    assert.equal(controller.getState().open, true);
    assert.equal(controller.getDisclosureController().isOpen("content"), true);
    assert.deepEqual(changes, [true]);

    controller.syncOptions({ disabled: true });
    assert.equal(controller.resolveSurfaceState(), "disabled");
    assert.equal(
      controller.toggle((open) => changes.push(open)),
      null,
    );
  });

  await it("toggles cleanly and exposes ARIA attributes when given a Voloux Button trigger", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Collapsible,
          {
            testId: "btn-collapsible",
            trigger: createElement(Button, { emphasis: "outline" }, "Toggle details"),
          },
          "Expanded details",
        ),
      ),
    );

    try {
      const trigger = tree.getByTestId("btn-collapsible-trigger");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
      act(() => {
        trigger.click();
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      const content = tree.getByTestId("btn-collapsible-content");
      assert.equal(trigger.getAttribute("aria-controls"), content.getAttribute("id"));
      assert.ok(content.textContent.includes("Expanded details"));
    } finally {
      tree.unmount();
    }
  });
});
