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

import type { ReactElement } from "react";

import type {
  ScheduleEvent,
  ScheduleSlotRequest,
} from "../../../../dist/components/schedule-view/index.js";

const SAMPLE_EVENTS: readonly ScheduleEvent[] = [
  { id: "standup", title: "Daily Standup", startMinutes: 540, endMinutes: 600, dayIndex: 0 },
  { id: "design", title: "Design Sync", startMinutes: 570, endMinutes: 630, dayIndex: 0 },
  { id: "review", title: "Sprint Review", startMinutes: 660, endMinutes: 720, dayIndex: 2 },
];

function weekIn(timeZone: string): ReactElement {
  return createElement(
    VolouxProvider,
    { config: { defaults: { date: { timeZone } } } },
    createElement(ScheduleView, {
      currentTimeMinutes: 690,
      defaultView: "week",
      events: SAMPLE_EVENTS,
      testId: "sched",
    }),
  );
}

/** How wide the days of a week are at least in a schedule of this width, and where it opens. */
function openWeek(
  width: number,
  events: readonly ScheduleEvent[],
  direction: "ltr" | "rtl" = "ltr",
): { readonly leastWidth: string; readonly scrolls: readonly unknown[] } {
  const onPage = (content: ReactElement | null): ReactElement =>
    createElement(
      VolouxProvider,
      { config: { preset: "elevated", layout: { direction } } },
      content,
    );
  const tree = DomTestController.renderWeb(onPage(null));
  const scrolls: unknown[] = [];
  Object.defineProperties(HTMLElement.prototype, {
    getBoundingClientRect: {
      configurable: true,
      value: () => ({ x: 0, y: 0, left: 0, top: 0, right: width, bottom: 300, width, height: 300 }),
    },
    scrollTo: {
      configurable: true,
      value: (options: unknown) => {
        scrolls.push(options);
      },
    },
  });
  try {
    tree.rerender(
      onPage(
        createElement(ScheduleView, {
          currentTimeMinutes: 690,
          defaultView: "week",
          events,
          testId: "sched",
        }),
      ),
    );
    const content = tree.getByTestId("sched-days").querySelector<HTMLElement>(":scope > div");
    return { leastWidth: content?.style.minWidth ?? "", scrolls };
  } finally {
    Reflect.deleteProperty(HTMLElement.prototype, "getBoundingClientRect");
    Reflect.deleteProperty(HTMLElement.prototype, "scrollTo");
    tree.unmount();
  }
}

const DAY_HOURS = { startHour: 8, endHour: 18 } as const;

/** Drags within a day whose hours are 48px high each, and lists what an app hears of it. */
function dragOnDay(
  view: Partial<Parameters<typeof ScheduleView>[0]>,
  run: (page: {
    readonly find: (testId: string) => HTMLElement;
    readonly has: (testId: string) => boolean;
    readonly send: (target: HTMLElement, type: string, init: PointerEventInit) => void;
    readonly outside: HTMLElement;
    readonly calls: Array<readonly unknown[]>;
  }) => void,
): void {
  const calls: Array<readonly unknown[]> = [];
  const listen =
    (name: string) =>
    (...values: readonly unknown[]): void => {
      calls.push([name, ...values]);
    };
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated" } },
      createElement(ScheduleView, {
        ...DAY_HOURS,
        events: SAMPLE_EVENTS,
        defaultView: "day",
        testId: "sched",
        onCreateSlot: listen("create"),
        onMoveEvent: listen("move"),
        onResizeEvent: listen("resize"),
        ...view,
      }),
    ),
  );
  try {
    const column = tree.getByTestId("sched-slot-0-10").parentElement;
    assert.ok(column !== null);
    Reflect.set(column, "getBoundingClientRect", () => ({ top: 0, width: 200, height: 480 }));
    run({
      find: tree.getByTestId,
      has: (testId) => tree.query(`[data-testid="${testId}"]`) !== null,
      send: (target, type, init) => {
        act(() => {
          const pointer = { bubbles: true, buttons: 1, pointerId: 1, ...init };
          target.dispatchEvent(new PointerEvent(type, pointer));
        });
      },
      outside: tree.container,
      calls,
    });
  } finally {
    tree.unmount();
  }
}

await describe("ScheduleView", async () => {
  await it("scrolls to today in a week whose days would get too narrow", (context) => {
    // A Friday, the sixth day of a week that starts on Sunday.
    context.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 25, 12) });
    const [, design] = SAMPLE_EVENTS;
    assert.ok(design !== undefined);
    assert.deepEqual(openWeek(528, SAMPLE_EVENTS), { leastWidth: "536px", scrolls: [] });
    assert.deepEqual(openWeek(527, [design]), { leastWidth: "648px", scrolls: [{ left: 460 }] });
    assert.deepEqual(openWeek(240, [design], "rtl").scrolls, [{ left: -460 }]);
    assert.equal(openWeek(527, SAMPLE_EVENTS).leastWidth, "956px", "two events at the same time");
  });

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

  await it("moves events by the width of a day and shows the day they are dragged to", () => {
    const moves: Array<readonly unknown[]> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ScheduleView, {
          events: SAMPLE_EVENTS,
          defaultView: "week",
          onMoveEvent: (...move) => {
            moves.push(move);
          },
          testId: "sched",
        }),
      ),
    );
    try {
      // Two events at the same time are half as wide as the day. Days are 5px apart.
      const block = tree.getByTestId("sched-event-standup").parentElement;
      const day = block?.parentElement?.parentElement;
      assert.ok(block !== null && day !== null && day !== undefined);
      Reflect.set(block, "getBoundingClientRect", () => ({ top: 0, width: 50, height: 48 }));
      assert.equal(block.style.touchAction, "none", "a finger drags it instead of the week");
      const send = (type: string, clientX: number): void => {
        act(() => {
          block.dispatchEvent(
            new PointerEvent(type, { clientX, clientY: 60, bubbles: true, pointerId: 1 }),
          );
        });
      };
      send("pointerdown", 100);
      send("pointermove", 210);
      assert.equal(block.style.transform, "translateX(105px)");
      assert.equal(day.style.zIndex, "5", "it stands above the events of the other day");
      send("pointerup", 210);
      assert.deepEqual(moves, [["standup", 540, 1]]);
      assert.equal(block.style.transform, "");
      assert.equal(day.style.zIndex, "");

      // A quick mouse is beside the event before it reports its first move.
      const sendBeside = (type: string, clientX: number, buttons: number): void => {
        act(() => {
          const init = { clientX, clientY: 60, bubbles: true, buttons, pointerId: 1 };
          tree.container.dispatchEvent(new PointerEvent(type, init));
        });
      };
      send("pointerdown", 100);
      sendBeside("pointermove", 210, 1);
      assert.equal(block.style.transform, "translateX(105px)");
      send("pointerup", 210);
      assert.equal(moves.length, 2);

      send("pointerdown", 100);
      sendBeside("pointermove", 102, 1);
      sendBeside("pointerup", 102, 0);
      send("pointermove", 210);
      assert.equal(block.style.transform, "", "a press that has ended does not drag");
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the focus on an event that the keyboard moves to another day", () => {
    let events = SAMPLE_EVENTS;
    const renderWeek = (): ReactElement =>
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ScheduleView, {
          events,
          defaultView: "week",
          onMoveEvent: (id, startMinutes, dayIndex) => {
            events = events.map((event) =>
              event.id === id ? { ...event, startMinutes, dayIndex } : event,
            );
          },
          testId: "sched",
        }),
      );
    const tree = DomTestController.renderWeb(renderWeek());
    try {
      act(() => {
        tree.getByTestId("sched-event-review").focus();
      });
      for (const dayIndex of [3, 4]) {
        DomTestController.dispatchKey(tree.getByTestId("sched-event-review"), "ArrowRight");
        tree.rerender(renderWeek());
        assert.equal(events.at(-1)?.dayIndex, dayIndex);
        const { activeElement } = tree.container.ownerDocument;
        assert.ok(activeElement === tree.getByTestId("sched-event-review"));
      }
    } finally {
      tree.unmount();
    }
  });

  await it("shows the same days as before when the days of a scrolling week get wider", () => {
    const scrolls: unknown[] = [];
    const area = {
      scrollLeft: 0,
      scrollTo: (options: { readonly x: number }): void => {
        scrolls.push(options.x);
        area.scrollLeft = options.x;
      },
    };
    const controller = new ScheduleViewController({ events: SAMPLE_EVENTS, firstDayOfWeek: 0 });
    const align = (dayStep: number, isScrolling = true): void => {
      controller.alignWeek(area, { dayStep, firstDayIndex: 5, isRtl: false, isScrolling });
    };
    align(92);
    align(92);
    area.scrollLeft = 184;
    align(136);
    assert.deepEqual(scrolls, [460, 272], "it opens at the current day, and stays at the third");
    align(76, false);
    align(92);
    assert.deepEqual(scrolls, [460, 272, 460], "it opened again");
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

  await it("creates, moves, and resizes nothing when the browser takes a finger away", () => {
    dragOnDay({}, ({ find, has, send, calls }) => {
      const touch = { pointerType: "touch" };
      const slot = find("sched-slot-0-12");
      send(slot, "pointerdown", { ...touch, clientY: 200 });
      send(slot, "pointermove", { ...touch, clientY: 290 });
      assert.ok(has("sched-create-preview"));
      send(slot, "pointercancel", { ...touch, buttons: 0, clientY: 290 });
      assert.ok(!has("sched-create-preview"));

      const event = find("sched-event-standup");
      send(event, "pointerdown", { ...touch, clientY: 50 });
      send(event, "pointermove", { ...touch, clientY: 150 });
      send(event, "pointercancel", { ...touch, buttons: 0, clientY: 150 });

      const handle = find("sched-event-resize-standup");
      send(handle, "pointerdown", { ...touch, clientY: 90 });
      send(handle, "pointermove", { ...touch, clientY: 190 });
      send(handle, "pointercancel", { ...touch, buttons: 0, clientY: 190 });
      assert.equal(calls.length, 0);

      // The same drags, released by the finger.
      send(slot, "pointerdown", { ...touch, clientY: 192 });
      send(slot, "pointermove", { ...touch, clientY: 288 });
      send(slot, "pointerup", { ...touch, buttons: 0, clientY: 288 });
      send(handle, "pointerdown", { ...touch, clientY: 90 });
      send(handle, "pointermove", { ...touch, clientY: 138 });
      send(handle, "pointerup", { ...touch, buttons: 0, clientY: 138 });
      assert.deepEqual(calls, [
        ["create", { dayIndex: 0, startMinutes: 720, endMinutes: 855 }],
        ["resize", "standup", 120],
      ]);
    });
  });

  await it("ends a drag of the mouse that is released beside the day or below a menu", () => {
    dragOnDay({}, ({ find, has, send, outside, calls }) => {
      const mouse = { pointerType: "mouse" };
      const slot = find("sched-slot-0-12");
      send(slot, "pointerdown", { ...mouse, clientY: 192 });
      send(slot, "pointermove", { ...mouse, clientY: 288 });
      send(outside, "pointerup", { ...mouse, buttons: 0, clientX: 900, clientY: 288 });
      assert.deepEqual(calls, [["create", { dayIndex: 0, startMinutes: 720, endMinutes: 855 }]]);
      assert.ok(!has("sched-create-preview"));

      // The right button opens a menu in the middle of a drag.
      send(slot, "pointerdown", { ...mouse, clientY: 192 });
      send(slot, "pointermove", { ...mouse, clientY: 288 });
      act(() => {
        slot.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, button: 2, buttons: 3 }));
      });
      assert.ok(!has("sched-create-preview"));
      send(slot, "pointermove", { ...mouse, buttons: 0, clientY: 330 });
      assert.equal(calls.length, 1);
    });
  });

  await it("creates an event with the first press after a drag", () => {
    dragOnDay({}, ({ find, send, calls }) => {
      send(find("sched-slot-0-12"), "pointerdown", { clientY: 192 });
      send(find("sched-slot-0-12"), "pointermove", { clientY: 288 });
      // A click goes to what the two slots have in common, and to none of them.
      send(find("sched-slot-0-14"), "pointerup", { buttons: 0, clientY: 288 });
      act(() => {
        find("sched-slot-0-10").click();
      });
      assert.deepEqual(calls[1], ["create", { dayIndex: 0, startMinutes: 600, endMinutes: 660 }]);
    });
  });

  await it("reports only new times and durations of events", () => {
    const events: readonly ScheduleEvent[] = [
      { id: "late", title: "Dinner", startMinutes: 1010, endMinutes: 1080, dayIndex: 0 },
    ];
    dragOnDay({ events }, ({ find, send, calls }) => {
      const handle = find("sched-event-resize-late");
      send(handle, "pointerdown", { clientY: 480 });
      send(handle, "pointerup", { buttons: 0, clientY: 480 });
      const event = find("sched-event-late");
      DomTestController.dispatchKey(event, "ArrowDown");
      DomTestController.dispatchKey(event, "ArrowDown", { shiftKey: true });
      assert.equal(calls.length, 0, "it ends with the day, and 70 minutes are left as they are");
      DomTestController.dispatchKey(event, "ArrowUp");
      assert.deepEqual(calls, [["move", "late", 995, 0]]);
    });
  });

  await it("draws the current time in the day of the configured time zone", (context) => {
    // A Thursday at noon in London, and already Friday on the island of Kiritimati.
    context.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2026, 11, 31, 12) });
    const tree = DomTestController.renderWeb(weekIn("UTC"));
    const readDay = (): string | null | undefined =>
      tree
        .getByTestId("sched-needle")
        .parentElement?.querySelector("[data-testid^='sched-slot-']")
        ?.getAttribute("data-testid");
    try {
      assert.equal(readDay(), "sched-slot-4-8");
      tree.rerender(weekIn("Pacific/Kiritimati"));
      assert.equal(readDay(), "sched-slot-5-8");
      context.mock.timers.setTime(Date.UTC(2027, 0, 1, 12));
      tree.rerender(weekIn("Pacific/Kiritimati"));
      assert.equal(readDay(), "sched-slot-6-8", "a day later, on the same page");
    } finally {
      tree.unmount();
    }
  });

  await it("names the end of the day in the agenda", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        null,
        createElement(ScheduleView, {
          defaultView: "agenda",
          events: [{ id: "party", title: "Party", startMinutes: 1200, endMinutes: 1440 }],
        }),
      ),
    );
    assert.ok(html.includes("20:00–24:00"));
  });
});
