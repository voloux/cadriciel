import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { SwipeableRow } from "../../../../dist/components/swipeable-row/index.js";

await describe("SwipeableRow", async () => {
  await it("commits swipe actions past threshold and reveals desktop hover action tray", () => {
    let archived = 0;
    let deleted = 0;
    const directions: string[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          SwipeableRow,
          {
            testId: "mail-row",
            thresholdPx: 60,
            leadingActions: [
              {
                id: "archive",
                label: "Archive",
                tone: "brand",
                onAction: () => {
                  archived += 1;
                },
              },
            ],
            trailingActions: [
              {
                id: "delete",
                label: "Delete",
                tone: "danger",
                onAction: () => {
                  deleted += 1;
                },
              },
            ],
            onSwipeCommit: (dir: "positive" | "negative") => {
              directions.push(dir);
            },
          },
          createElement("span", null, "Quarterly report"),
        ),
      ),
    );

    try {
      const row = tree.getByTestId("mail-row");

      // Swipe right past threshold -> triggers leading action ("archive")
      act(() => {
        row.dispatchEvent(new MouseEvent("pointerdown", { clientX: 0, bubbles: true }));
      });
      act(() => {
        row.dispatchEvent(new MouseEvent("pointermove", { clientX: 100, bubbles: true }));
      });
      act(() => {
        row.dispatchEvent(new MouseEvent("pointerup", { clientX: 100, bubbles: true }));
      });

      assert.equal(archived, 1);
      assert.deepEqual(directions, ["positive"]);

      // Hover reveals desktop action tray
      act(() => {
        row.dispatchEvent(new MouseEvent("pointerover", { bubbles: true }));
      });
      const deleteBtn = tree.getByTestId("mail-row-hover-trailing-action-delete");
      act(() => {
        deleteBtn.click();
      });
      assert.equal(deleted, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          SwipeableRow,
          { testId: "ssr-swipe" },
          createElement("span", null, "Inbox item"),
        ),
      ),
    );

    assert.ok(html.includes("Inbox item"));
  });
});
