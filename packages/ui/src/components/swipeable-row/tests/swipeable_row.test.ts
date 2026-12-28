import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  SwipeableRow,
  SwipeableRowController,
  SwipeableRowModel,
} from "../../../../dist/components/swipeable-row/index.js";

import type { ReactElement } from "react";

function rowWith(borderRadius?: number): ReactElement {
  return createElement(
    VolouxProvider,
    { config: { preset: "elevated" } },
    createElement(
      SwipeableRow,
      {
        style: { borderRadius },
        testId: "row",
        trailingActions: [{ id: "a", label: "Archive", onAction: () => undefined }],
      },
      "Report",
    ),
  );
}

await describe("SwipeableRow", async () => {
  await it("commits swipe actions past threshold and reveals desktop hover action tray", () => {
    let archived = 0;
    let deleted = 0;
    const directions: string[] = [];

    const tree = DomTestController.renderWeb(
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

  await it("keeps a snapped-open tray open and never commits from a tap", () => {
    let archived = 0;
    let deleted = 0;
    const directions: string[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          SwipeableRow,
          {
            testId: "tap-row",
            thresholdPx: 60,
            velocityThreshold: 1_000_000,
            leadingActions: [
              {
                id: "archive",
                label: "Archive",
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
          createElement("input", { "data-testid": "tap-row-field", type: "text" }),
        ),
      ),
    );

    try {
      const row = tree.getByTestId("tap-row");

      // A short swipe (below the commit threshold) snaps the leading tray open.
      act(() => {
        row.dispatchEvent(new MouseEvent("pointerdown", { clientX: 0, bubbles: true }));
      });
      act(() => {
        row.dispatchEvent(new MouseEvent("pointermove", { clientX: 40, bubbles: true }));
      });
      act(() => {
        row.dispatchEvent(new MouseEvent("pointerup", { clientX: 40, bubbles: true }));
      });
      assert.ok(tree.container.querySelector('[data-testid="tap-row-leading-tray"]') !== null);

      // Browsers fire lostpointercapture after the pointerup of a captured swipe.
      act(() => {
        row.dispatchEvent(new Event("lostpointercapture", { bubbles: true }));
      });
      assert.ok(tree.container.querySelector('[data-testid="tap-row-leading-tray"]') !== null);
      assert.equal(archived, 0);

      // The open tray rests beyond the commit threshold; a tap must close it, not commit.
      act(() => {
        row.dispatchEvent(new MouseEvent("pointerdown", { clientX: 200, bubbles: true }));
      });
      act(() => {
        row.dispatchEvent(new MouseEvent("pointerup", { clientX: 200, bubbles: true }));
      });
      assert.equal(archived, 0);
      assert.equal(deleted, 0);
      assert.deepEqual(directions, []);
      assert.equal(tree.container.querySelector('[data-testid="tap-row-leading-tray"]'), null);

      // Non-primary buttons never start a swipe.
      act(() => {
        row.dispatchEvent(new MouseEvent("pointerdown", { clientX: 0, button: 2, bubbles: true }));
      });
      act(() => {
        row.dispatchEvent(new MouseEvent("pointermove", { clientX: 120, bubbles: true }));
      });
      act(() => {
        row.dispatchEvent(new MouseEvent("pointerup", { clientX: 120, bubbles: true }));
      });
      assert.equal(archived, 0);

      // Arrow keys typed into a field inside the row move its caret, not the row.
      const field = tree.getByTestId("tap-row-field");
      act(() => {
        field.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.equal(tree.container.querySelector('[data-testid="tap-row-leading-tray"]'), null);
      act(() => {
        row.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.ok(tree.container.querySelector('[data-testid="tap-row-leading-tray"]') !== null);
    } finally {
      tree.unmount();
    }
  });

  await it("stays where it is while a press is no swipe", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          SwipeableRow,
          {
            testId: "row",
            thresholdPx: 60,
            velocityThreshold: 1_000_000,
            trailingActions: [{ id: "delete", label: "Delete", onAction: (): void => undefined }],
          },
          "Quarterly report",
        ),
      ),
    );
    /** Where the content is after a press that moved through these points. */
    const press = (...points: ReadonlyArray<readonly [number, number]>): string => {
      const row = tree.getByTestId("row");
      const path = [[200, 20] as const, ...points];
      const last = path.at(-1) ?? [0, 0];
      const send = (type: string, [clientX, clientY]: readonly [number, number]): void => {
        act(() => {
          const init = { bubbles: true, buttons: 1, clientX, clientY, pointerId: 1 };
          row.dispatchEvent(new PointerEvent(type, { ...init, pointerType: "touch" }));
        });
      };
      send("pointerdown", [200, 20]);
      for (const point of points) {
        send("pointermove", point);
      }
      send("pointerup", last);
      return tree.getByTestId("row-content").style.transform;
    };
    try {
      assert.equal(press([197, 21], [196, 21]), "", "a hand is never quite still");
      assert.equal(press([197, 22], [196, 26], [196, 60]), "", "the page is scrolled");
      assert.notEqual(press([190, 20], [150, 20]), "", "its actions are swiped open");
    } finally {
      tree.unmount();
    }
  });

  await it("offers its actions to a resting mouse, not to a finger or beside a swiped row", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          SwipeableRow,
          {
            testId: "row",
            trailingActions: [{ id: "delete", label: "Delete", onAction: (): void => undefined }],
          },
          "Quarterly report",
        ),
      ),
    );
    const isTrayShown = (): boolean => tree.query('[data-testid="row-hover-tray"]') !== null;
    const send = (type: string, pointerType: string, clientX = 0): void => {
      act(() => {
        const init = { bubbles: true, buttons: 1, clientX, pointerId: 1, pointerType };
        tree.getByTestId("row").dispatchEvent(new PointerEvent(type, init));
      });
    };
    try {
      send("pointerover", "touch");
      assert.equal(isTrayShown(), false);
      send("pointerout", "touch");
      send("pointerover", "mouse");
      assert.equal(isTrayShown(), true);
      send("pointerdown", "mouse", 100);
      send("pointermove", "mouse", 60);
      assert.equal(isTrayShown(), false);
    } finally {
      tree.unmount();
    }
  });

  await it("cuts its content off only while that slides, or at round corners", () => {
    const tree = DomTestController.renderWeb(rowWith());
    try {
      const row = tree.getByTestId("row");
      const { style: contentStyle } = tree.getByTestId("row-content");
      assert.equal(row.style.overflow, "visible");
      assert.equal(contentStyle.backgroundColor, "transparent");
      DomTestController.dispatchKey(row, "ArrowLeft");
      assert.equal(row.style.overflow, "hidden");
      // Covers the actions behind the content.
      assert.match(contentStyle.backgroundColor, /^var\(--vx-backdrop, /u);
      DomTestController.dispatchKey(row, "Escape");
      assert.equal(row.style.overflow, "visible");
      assert.equal(contentStyle.backgroundColor, "transparent");
      tree.rerender(rowWith(12));
      assert.equal(row.style.overflow, "hidden");
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly in SSR", () => {
    const html = DomTestController.renderSsr(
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

  await it("manages swipe offset and action execution via SwipeableRowModel and SwipeableRowController", () => {
    const model = new SwipeableRowModel();
    const controller = new SwipeableRowController(model);
    let ran = 0;

    controller.setHovered(true);
    assert.equal(controller.getState().hovered, true);

    controller.executeAction({
      id: "pin",
      label: "Pin",
      onAction: () => {
        ran += 1;
      },
    });
    assert.equal(ran, 1);
    assert.equal(controller.getState().offsetX, 0);
  });
});
