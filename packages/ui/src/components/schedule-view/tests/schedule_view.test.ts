import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { TemporalController, TemporalModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  ScheduleView,
  ScheduleViewController,
  ScheduleViewModel,
} from "../../../../dist/components/schedule-view/index.js";

import type {
  ScheduleEvent,
  ScheduleSlotRequest,
} from "../../../../dist/components/schedule-view/index.js";

const SAMPLE_EVENTS: readonly ScheduleEvent[] = [
  { id: "standup", title: "Daily Standup", startMinutes: 540, endMinutes: 600, dayIndex: 0 },
  { id: "design", title: "Design Sync", startMinutes: 570, endMinutes: 630, dayIndex: 0 },
  { id: "review", title: "Sprint Review", startMinutes: 660, endMinutes: 720, dayIndex: 2 },
];

await describe("ScheduleView", async () => {
  await it("shows the title of a short event in the middle, whatever the brand's spacing", () => {
    for (const spacingUnit of [4, 8]) {
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated", geometry: { spacingUnit, radiusBase: 10 } } },
          createElement(ScheduleView, {
            events: [
              { id: "call", title: "Call", startMinutes: 540, endMinutes: 570, dayIndex: 0 },
            ],
            defaultView: "day",
            startHour: 8,
            endHour: 14,
            slotHeight: 44,
            testId: "sched",
          }),
        ),
      );
      try {
        const title = [...tree.getByTestId("sched-event-call").querySelectorAll("span")].find(
          (node) => node.textContent === "Call",
        );
        const frame = title?.closest<HTMLElement>('[style*="padding-block"]');
        assert.ok(title !== undefined && frame !== null && frame !== undefined);
        const block = tree.getByTestId("sched-event-call");
        const height = Number.parseFloat(
          block.style.height === "" ? frame.style.height : block.style.height,
        );
        const padding = Number.parseFloat(frame.style.paddingBlock);
        assert.ok(Number.parseFloat(title.style.lineHeight) + 2 * padding <= height);
      } finally {
        tree.unmount();
      }
    }
  });

  await it("partitions overlapping events, renders current-time needle, and fires callbacks", () => {
    const selectedEvents: ScheduleEvent[] = [];
    const createdSlots: ScheduleSlotRequest[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ScheduleView, {
          events: SAMPLE_EVENTS,
          defaultView: "day",
          startHour: 8,
          endHour: 14,
          currentTimeMinutes: 600,
          testId: "sched",
          onSelectEvent: (event) => {
            selectedEvents.push(event);
          },
          onCreateSlot: (slot) => {
            createdSlots.push(slot);
          },
        }),
      ),
    );

    try {
      const standup = tree.getByTestId("sched-event-standup");
      const design = tree.getByTestId("sched-event-design");
      assert.equal(standup.parentElement?.style.width, "50%");
      assert.equal(design.parentElement?.style.width, "50%");

      const needle = tree.getByTestId("sched-needle");
      assert.equal(needle.style.height, "2px");

      act(() => {
        standup.click();
      });
      assert.equal(selectedEvents[0]?.id, "standup");

      act(() => {
        tree.getByTestId("sched-slot-0-10").click();
      });
      assert.deepEqual(createdSlots[0], { dayIndex: 0, startMinutes: 600, endMinutes: 660 });
    } finally {
      tree.unmount();
    }
  });

  await it("switches between day, week, and agenda views", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ScheduleView, {
          events: SAMPLE_EVENTS,
          defaultView: "day",
          testId: "view-sched",
        }),
      ),
    );

    try {
      act(() => {
        tree.getByTestId("view-sched-view-week").click();
      });
      assert.equal(tree.getByTestId("view-sched-view-week").getAttribute("aria-selected"), "true");

      act(() => {
        tree.getByTestId("view-sched-view-agenda").click();
      });
      const agenda = tree.getByTestId("view-sched-agenda");
      assert.ok(agenda.textContent.includes("Daily Standup"));
      assert.ok(agenda.textContent.includes("Sprint Review"));
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly during SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ScheduleView, { events: SAMPLE_EVENTS, view: "agenda" }),
      ),
    );
    assert.ok(html.includes("Daily Standup"));
    assert.ok(html.includes("Design Sync"));
  });

  await it("renders agenda rows as list items that contain the event buttons", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ScheduleView, {
          events: SAMPLE_EVENTS,
          defaultView: "agenda",
          testId: "agenda-sched",
        }),
      ),
    );

    try {
      const agenda = tree.getByTestId("agenda-sched-agenda");
      const items = [...agenda.querySelectorAll('[role="listitem"]')];
      assert.equal(items.length, SAMPLE_EVENTS.length);
      for (const item of items) {
        assert.notEqual(item.tagName, "BUTTON");
        const button = item.querySelector("button");
        assert.ok(button !== null);
        assert.equal(button.getAttribute("role"), null);
      }
    } finally {
      tree.unmount();
    }
  });

  await it("extends TemporalModel and TemporalController with ScheduleOverlapSolver partitioning", () => {
    const model = new ScheduleViewModel({
      events: SAMPLE_EVENTS,
      defaultView: "day",
      firstDayOfWeek: 1,
    });
    const controller = new ScheduleViewController(model);

    assert.ok(model instanceof TemporalModel);
    assert.ok(controller instanceof TemporalController);
    const day0Layout = controller.getState().layoutByDay.get(0);
    assert.ok(day0Layout !== undefined);
    assert.equal(day0Layout.length, 2);
    assert.equal(day0Layout[0]?.totalColumns, 2);

    controller.switchView("week");
    assert.equal(controller.getState().activeView, "week");
    assert.equal(controller.getState().dayColumns.length, 7);
  });
});
