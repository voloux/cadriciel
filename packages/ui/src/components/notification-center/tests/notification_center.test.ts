import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  NotificationCenter,
  NotificationCenterController,
  NotificationCenterModel,
  NotificationRowController,
  NotificationRowModel,
} from "../../../../dist/components/notification-center/index.js";

await describe("NotificationCenter", async () => {
  await it("filters unread items, displays unread badge, triggers actions, and renders empty state", () => {
    const readIds: string[] = [];
    const archivedIds: string[] = [];
    const selectedIds: string[] = [];
    let markedAll = 0;

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(NotificationCenter, {
          items: [
            {
              id: "n1",
              title: "Deploy succeeded",
              category: "Deployments",
              timestamp: "2m ago",
              read: false,
              tone: "success",
            },
            {
              id: "n2",
              title: "Weekly digest ready",
              category: "Reports",
              timestamp: "1h ago",
              read: true,
            },
          ],
          onMarkRead: (id) => {
            readIds.push(id);
          },
          onMarkAllRead: () => {
            markedAll += 1;
          },
          onArchive: (id) => {
            archivedIds.push(id);
          },
          onSelect: (item) => {
            selectedIds.push(item.id);
          },
          testId: "inbox",
        }),
      ),
    );

    try {
      assert.equal(view.getByTestId("inbox-unread-badge").textContent, "1");
      assert.ok(view.getByTestId("inbox-item-n1").textContent.includes("Deploy succeeded"));
      assert.ok(view.getByTestId("inbox-item-n2").textContent.includes("Weekly digest"));

      // Unread state is exposed to assistive tech, not only as a coloured dot.
      const selectUnread = view.getByTestId("inbox-select-n1");
      assert.notEqual(selectUnread.querySelector('[role="img"][aria-label="Unread"]'), null);
      assert.equal(view.getByTestId("inbox-select-n2").querySelector('[role="img"]'), null);

      // Pressing the row must not capture the pointer on the swipe wrapper: capture retargets
      // the browser's click away from the select button.
      const swipeWrapper = selectUnread.parentElement;
      assert.ok(swipeWrapper instanceof HTMLElement);
      let captures = 0;
      Object.defineProperty(swipeWrapper, "setPointerCapture", {
        configurable: true,
        value: (): void => {
          captures += 1;
        },
      });
      DomTestController.dispatchPointer(selectUnread, "pointerdown");
      DomTestController.dispatchPointer(selectUnread, "pointerup");
      assert.equal(captures, 0);

      act(() => {
        view.getByTestId("inbox-filter-unread").click();
      });

      assert.equal(view.container.querySelector('[data-testid="inbox-item-n2"]'), null);

      act(() => {
        view.getByTestId("inbox-select-n1").click();
        view.getByTestId("inbox-mark-read-n1").click();
        view.getByTestId("inbox-archive-n1").click();
        view.getByTestId("inbox-mark-all-read").click();
      });

      assert.deepEqual(selectedIds, ["n1"]);
      assert.deepEqual(readIds, ["n1"]);
      assert.deepEqual(archivedIds, ["n1"]);
      assert.equal(markedAll, 1);
    } finally {
      view.unmount();
    }

    const emptyView = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(NotificationCenter, { items: [], testId: "empty-inbox" }),
      ),
    );

    try {
      assert.ok(emptyView.getByTestId("empty-inbox-empty").textContent.includes("caught up"));
    } finally {
      emptyView.unmount();
    }
  });

  await it("manages filter, grouping, and row actions through NotificationCenterModel and NotificationRowController", () => {
    const centerModel = new NotificationCenterModel({ defaultFilter: "all" });
    const centerController = new NotificationCenterController(centerModel);
    const items = [
      { id: "a", title: "Alpha", category: "Build", timestamp: "1m", read: false },
      { id: "b", title: "Beta", timestamp: "2m", read: true },
    ] as const;

    assert.equal(centerController.countUnread(items), 1);
    centerController.selectFilter("unread", {});
    assert.equal(centerController.getActiveFilter(), "unread");
    const filtered = centerController.filterItems(items);
    assert.equal(filtered.length, 1);
    assert.equal(centerController.groupItems(filtered)[0]?.category, "Build");

    const rowModel = new NotificationRowModel();
    const rowController = new NotificationRowController(rowModel);
    rowController.setRowHovered(true);
    assert.equal(rowController.shouldShowRowActions(), true);
    const archived: string[] = [];
    rowController.handleArchive("a", (id) => {
      archived.push(id);
    });
    assert.deepEqual(archived, ["a"]);
    assert.equal(rowModel.getState().archiving, true);
  });

  await it("shows an archived item in its place again when the app keeps it", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    for (const reducedMotion of ["system", "instant"] as const) {
      const view = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { motion: { reducedMotion } } },
          createElement(NotificationCenter, {
            items: [{ id: "n1", title: "Invoice", timestamp: "now", read: true }],
            testId: "inbox",
            onArchive: () => {},
          }),
        ),
      );
      try {
        const item = view.getByTestId("inbox-item-n1");
        const readShift = (): string | undefined =>
          view.getByTestId("inbox-select-n1").parentElement?.style.transform;
        act(() => {
          view.getByTestId("inbox-archive-n1").click();
        });
        assert.notEqual(item.style.opacity, "0");
        assert.equal(
          readShift(),
          `translate3d(${reducedMotion === "instant" ? "0" : "16px"}, 0, 0)`,
        );
        act(() => {
          context.mock.timers.tick(NotificationRowController.ARCHIVING_MS);
        });
        assert.equal(readShift(), "translate3d(0, 0, 0)");
      } finally {
        view.unmount();
      }
    }
  });

  await it("supports SSR rendering", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(NotificationCenter, {
          items: [{ id: "n1", title: "SSR Notice", timestamp: "now", read: false }],
        }),
      ),
    );
    assert.ok(html.includes("SSR Notice"));
  });
});
