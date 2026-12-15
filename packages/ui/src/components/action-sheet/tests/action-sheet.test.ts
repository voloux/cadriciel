import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { ActionSheet } from "../../../../dist/components/action-sheet/index.js";

await describe("ActionSheet", async () => {
  await it("separates standard actions, destructive actions, and cancel pill, and dismisses on Escape", () => {
    const events: string[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ActionSheet, {
          open: true,
          onOpenChange: (nextOpen: boolean) => {
            events.push(`open:${String(nextOpen)}`);
          },
          title: "Photo Options",
          message: "Choose an action for this item",
          cancelLabel: "Dismiss",
          testId: "photo-sheet",
          actions: [
            {
              id: "share",
              label: "Share Photo",
              onPress: () => {
                events.push("share");
              },
            },
            {
              id: "delete",
              label: "Delete Permanently",
              tone: "destructive",
              onPress: () => {
                events.push("delete");
              },
            },
          ],
        }),
      ),
    );

    try {
      const dialog = document.querySelector('[data-testid="photo-sheet-dialog"]');
      assert.ok(dialog instanceof HTMLElement);
      assert.equal(dialog.getAttribute("role"), "dialog");
      assert.equal(dialog.getAttribute("aria-modal"), "true");
      assert.ok(dialog.textContent.includes("Photo Options"));
      assert.ok(dialog.textContent.includes("Choose an action for this item"));

      const standardGroup = document.querySelector('[data-testid="photo-sheet-standard-group"]');
      assert.ok(standardGroup instanceof HTMLElement);
      assert.ok(standardGroup.textContent.includes("Share Photo"));

      const destructiveGroup = document.querySelector(
        '[data-testid="photo-sheet-destructive-group"]',
      );
      assert.ok(destructiveGroup instanceof HTMLElement);
      assert.ok(destructiveGroup.textContent.includes("Delete Permanently"));

      const cancelButton = document.querySelector('[data-testid="photo-sheet-cancel"]');
      assert.ok(cancelButton instanceof HTMLElement);
      assert.ok(cancelButton.textContent.includes("Dismiss"));

      const shareAction = document.querySelector('[data-testid="photo-sheet-action-share"]');
      assert.ok(shareAction instanceof HTMLElement);
      act(() => {
        shareAction.click();
      });
      assert.deepEqual(events, ["share", "open:false"]);

      act(() => {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      assert.equal(events.at(-1), "open:false");
    } finally {
      tree.unmount();
    }
  });

  await it("renders nothing when closed and renders dialog in SSR when open", () => {
    const closedHtml = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(ActionSheet, {
          open: false,
          onOpenChange: () => {},
          actions: [{ id: "save", label: "Save" }],
        }),
      ),
    );
    assert.equal(closedHtml.includes('role="dialog"'), false);

    const openHtml = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(ActionSheet, {
          open: true,
          onOpenChange: () => {},
          title: "Manage Item",
          actions: [{ id: "save", label: "Save" }],
        }),
      ),
    );
    assert.ok(openHtml.includes('role="dialog"'));
    assert.ok(openHtml.includes("Manage Item"));
  });
});
