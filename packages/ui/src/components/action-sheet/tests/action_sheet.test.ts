import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  ActionSheet,
  ActionSheetController,
  ActionSheetModel,
} from "../../../../dist/components/action-sheet/index.js";

await describe("ActionSheet", async () => {
  await it("separates standard actions, destructive actions, and cancel pill, and dismisses on Escape", () => {
    const events: string[] = [];

    const tree = DomTestController.renderWeb(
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

  await it("tells the app how it was closed", () => {
    const reasons: Array<string | undefined> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(ActionSheet, {
          open: true,
          onOpenChange: (_open, details) => {
            reasons.push(details?.reason);
          },
          testId: "sheet",
          actions: [{ id: "copy", label: "Copy" }],
        }),
      ),
    );
    try {
      for (const part of ["cancel", "action-copy", "backdrop"]) {
        const element = document.querySelector<HTMLElement>(`[data-testid="sheet-${part}"]`);
        act(() => {
          element?.click();
        });
      }
      DomTestController.dispatchKey(document.activeElement ?? document.body, "Escape");
      assert.deepEqual(reasons, ["close-button", "item-press", "outside-press", "escape-key"]);
    } finally {
      tree.unmount();
    }
  });

  await it("rounds only the rows at the ends of a panel, following its inner edge", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            surface: { border: { width: 2 } },
            defaults: { tokens: { modalRadius: "20px" } },
          },
        },
        createElement(ActionSheet, {
          open: true,
          portalDisabled: true,
          actions: [
            { id: "share", label: "Share" },
            { id: "copy", label: "Copy" },
            { id: "delete", label: "Delete", tone: "destructive" },
          ],
          testId: "corner-sheet",
        }),
      ),
    );
    const corners = (id: string): readonly string[] => {
      const { style } = tree.getByTestId(`corner-sheet-${id}`);
      return [style.borderTopLeftRadius, style.borderBottomRightRadius];
    };

    try {
      assert.deepEqual(corners("action-share"), ["18px", "0px"]);
      assert.deepEqual(corners("action-copy"), ["0px", "0px"]);
      assert.deepEqual(corners("action-delete"), ["0px", "18px"]);
      assert.deepEqual(corners("cancel"), ["18px", "18px"]);
    } finally {
      tree.unmount();
    }
  });

  await it("renders nothing when closed and renders dialog in SSR when open", () => {
    const closedHtml = DomTestController.renderSsr(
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

    const openHtml = DomTestController.renderSsr(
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

  await it("partitions actions and manages dismissal via ActionSheetModel and ActionSheetController", () => {
    const events: string[] = [];
    const model = new ActionSheetModel(true);
    const controller = new ActionSheetController(model);
    controller.syncOptions({
      open: true,
      closeOnBackdropPress: true,
      onCancel: () => {
        events.push("cancel");
      },
      onOpenChange: (next) => {
        events.push(`open:${String(next)}`);
      },
    });

    const partitioned = ActionSheetController.partitionActions([
      { id: "a", label: "A" },
      { id: "b", label: "B", disabled: true },
      { id: "c", label: "C", tone: "destructive" },
    ]);
    assert.equal(partitioned.standardActions.length, 2);
    assert.equal(partitioned.destructiveActions.length, 1);
    assert.deepEqual(partitioned.focusableRowIds, ["a", "c", ActionSheetModel.CANCEL_ROW_ID]);
    assert.equal(controller.isSheetOpen(), true);

    controller.handleBackdropPointerDown();
    controller.handleBackdropClick();
    assert.deepEqual(events, ["cancel", "open:false"]);
    assert.equal(controller.isSheetOpen(), false);
  });
});
