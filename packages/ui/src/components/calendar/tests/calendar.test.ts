import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { TemporalController, TemporalModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Calendar,
  CalendarController,
  CalendarLocaleFormatter,
  CalendarModel,
  resolveTodayIso,
} from "../../../../dist/components/calendar/index.js";

import type { ReactElement } from "react";

import type { CalendarProps } from "../../../../dist/components/calendar/index.js";

function orderOf(locale: string): string {
  return CalendarLocaleFormatter.resolveDateSegmentOrder(locale).join(" ");
}

/** The month that a calendar shows first, and the day that the keyboard reaches first. */
function startOf(
  options: ConstructorParameters<typeof CalendarModel>[0],
): readonly [string, string] {
  const { headerLabel, tabTargetIso } = new CalendarModel(options).getState();
  return [headerLabel, tabTargetIso];
}

/** Width inside the frame of a calendar in a brand with the given spacing. */
const readRoom = (spacingUnit: number): number => {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated", geometry: { spacingUnit, radiusBase: 10 } } },
      createElement(Calendar, { defaultValue: "2026-03-15", testId: "cal" }),
    ),
  );
  try {
    const { style } = tree.getByTestId("cal");
    return Number.parseFloat(style.width) - 2 * Number.parseFloat(style.padding);
  } finally {
    tree.unmount();
  }
};

/** The title and three days of January 2026, as a calendar with these settings writes them. */
function readJanuary(locale: string, timeZone: string | undefined): readonly string[] {
  const html = DomTestController.renderSsr(
    createElement(
      VolouxProvider,
      { config: { defaults: { date: { timeZone } } } },
      createElement(Calendar, { locale, year: 2026, month: 0, id: "zoned", testId: "zoned" }),
    ),
  );
  return ["title", "day-2026-01-01", "day-2026-01-15", "day-2026-01-31"].map((part) => {
    const start = html.indexOf(`data-testid="zoned-${part}"`);
    return /^[^>]*>(?:<[^>]*>)*([^<]*)/u.exec(html.slice(start))?.[1] ?? "";
  });
}

function newYearIn(timeZone: string): ReactElement {
  return createElement(
    VolouxProvider,
    { config: { defaults: { date: { timeZone } } } },
    createElement(Calendar, { defaultValue: "2026-12-31", showTodayButton: true, testId: "zone" }),
  );
}

/** The day that has the focus after a key was pressed on another one. */
function focusAfter(isoDate: string, key: string): string {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      null,
      createElement(Calendar, { defaultValue: isoDate, testId: "keys" }),
    ),
  );
  try {
    DomTestController.dispatchKey(tree.getByTestId(`keys-day-${isoDate}`), key);
    return document.activeElement?.getAttribute("data-testid")?.replace("keys-day-", "") ?? "";
  } finally {
    tree.unmount();
  }
}

/** The rows of a grid with the text of their cells. */
function readRows(grid: HTMLElement): readonly string[] {
  return [...grid.children].map((row) => {
    assert.equal(row.getAttribute("role"), "row");
    return [...row.children]
      .map((cell) => {
        assert.equal(cell.getAttribute("role"), "gridcell");
        return cell.textContent;
      })
      .join(" ");
  });
}

/** The title of a calendar, and what has the focus after these keys, from the stop of Tab on. */
function pressKeys(
  options: CalendarProps & { readonly direction?: "ltr" | "rtl" },
  keys: readonly string[],
): string {
  const { direction = "ltr", ...props } = options;
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { layout: { direction } } },
      createElement(Calendar, { ...props, testId: "keys" }),
    ),
  );
  try {
    const stops = tree.queryAll('[role="gridcell"][tabindex="0"]');
    assert.equal(stops.length, 1, "Tab reaches one cell");
    act(() => {
      stops[0]?.focus();
    });
    for (const key of keys) {
      const active = document.activeElement;
      assert.ok(active instanceof HTMLElement && active !== document.body, `focus before ${key}`);
      DomTestController.dispatchKey(active, key);
    }
    const focused = document.activeElement?.getAttribute("data-testid") ?? "nothing";
    return `${tree.getByTestId("keys-title").textContent}: ${focused.replace("keys-", "")}`;
  } finally {
    tree.unmount();
  }
}

await describe("Calendar", async () => {
  await it("respects config.defaults.date.firstDayOfWeek and selects dates", () => {
    let selected: string | null = null;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { date: { firstDayOfWeek: 1 } } } },
        createElement(Calendar, {
          year: 2026,
          month: 2,
          testId: "cal",
          events: [{ date: "2026-03-15", tone: "success" }],
          disabledDates: ["2026-03-10"],
          onSelectDate: (iso) => {
            selected = iso;
          },
        }),
      ),
    );

    try {
      const weekdays = tree.getByTestId("cal-weekdays");
      assert.ok(weekdays.textContent.startsWith("Mo"));

      act(() => {
        tree.getByTestId("cal-day-2026-03-10").click();
      });
      assert.equal(selected, null);

      act(() => {
        tree.getByTestId("cal-day-2026-03-15").click();
      });
      assert.equal(selected, "2026-03-15");

      const eventDots = tree.getByTestId("cal-events-2026-03-15");
      assert.equal(eventDots.children.length, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("knows in which order languages write dates", () => {
    assert.equal(orderOf("en-US"), "month day year");
    assert.equal(orderOf("de-DE"), "day month year");
    assert.equal(orderOf("ja-JP"), "year month day");
    assert.equal(orderOf("ar-EG"), "day month year");
    assert.equal(orderOf("fa-IR"), "year month day");
    assert.equal(orderOf("not a locale"), "month day year");
  });

  await it("supports month -> year -> decade drill-down and keyboard navigation", () => {
    let selected: string | null = null;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Calendar, {
          defaultValue: "2026-03-15",
          testId: "drill-cal",
          onSelectDate: (iso) => {
            selected = iso;
          },
        }),
      ),
    );

    try {
      assert.ok(tree.getByTestId("drill-cal-title").textContent.includes("March 2026"));

      act(() => {
        tree.getByTestId("drill-cal-title").click();
      });
      assert.deepEqual(readRows(tree.getByTestId("drill-cal-year-grid")), [
        "Jan Feb Mar",
        "Apr May Jun",
        "Jul Aug Sep",
        "Oct Nov Dec",
      ]);

      act(() => {
        tree.getByTestId("drill-cal-title").click();
      });
      assert.deepEqual(readRows(tree.getByTestId("drill-cal-decade-grid")), [
        "2019 2020 2021",
        "2022 2023 2024",
        "2025 2026 2027",
        "2028 2029 2030",
      ]);

      act(() => {
        tree.getByTestId("drill-cal-year-2027").click();
      });
      act(() => {
        tree.getByTestId("drill-cal-month-5").click();
      });
      assert.ok(tree.getByTestId("drill-cal-title").textContent.includes("June 2027"));

      const dayBtn = tree.getByTestId("drill-cal-day-2027-06-01");
      DomTestController.dispatchKey(dayBtn, "Enter");
      assert.equal(selected, "2027-06-01");
    } finally {
      tree.unmount();
    }
  });

  await it("moves through the months of a year and the years of a decade with the keyboard", () => {
    const year: CalendarProps = { defaultValue: "2026-05-15", defaultView: "year" };
    assert.equal(pressKeys(year, []), "2026: month-4");
    assert.equal(pressKeys(year, ["ArrowRight"]), "2026: month-5");
    assert.equal(pressKeys(year, ["ArrowLeft", "ArrowLeft"]), "2026: month-2");
    assert.equal(pressKeys({ ...year, direction: "rtl" }, ["ArrowRight"]), "2026: month-3");
    assert.equal(pressKeys({ ...year, direction: "rtl" }, ["ArrowLeft"]), "2026: month-5");
    assert.equal(pressKeys(year, ["ArrowDown"]), "2026: month-7");
    assert.equal(pressKeys(year, ["Home"]), "2026: month-3");
    assert.equal(pressKeys(year, ["End"]), "2026: month-5");
    assert.equal(pressKeys(year, ["ArrowUp", "ArrowUp"]), "2025: month-10");
    assert.equal(pressKeys(year, ["End", "PageDown", "ArrowRight"]), "2027: month-6");

    const decade: CalendarProps = { defaultValue: "2026-05-15", defaultView: "decade" };
    assert.equal(pressKeys(decade, []), "2020–2029: year-2026");
    assert.equal(pressKeys(decade, ["ArrowRight"]), "2020–2029: year-2027");
    assert.equal(
      pressKeys({ ...decade, direction: "rtl" }, ["ArrowRight"]),
      "2020–2029: year-2025",
    );
    assert.equal(pressKeys(decade, ["ArrowUp", "Home"]), "2020–2029: year-2022");
    assert.equal(pressKeys(decade, ["ArrowDown", "ArrowRight"]), "2030–2039: year-2030");
    assert.equal(pressKeys(decade, ["PageUp"]), "2010–2019: year-2016");
  });

  await it("does not leave the allowed months and years with the keyboard", () => {
    const limits = { maxDate: "2027-02-10", minDate: "2026-04-20" };
    const props: CalendarProps = { ...limits, defaultValue: "2026-05-15" };
    const year: CalendarProps = { ...props, defaultView: "year" };
    assert.equal(pressKeys(year, ["ArrowLeft", "ArrowLeft"]), "2026: month-3");
    assert.equal(pressKeys(year, ["PageDown"]), "2027: month-1");
    const decade: CalendarProps = { ...props, defaultView: "decade" };
    assert.equal(pressKeys(decade, ["PageDown"]), "2020–2029: year-2027");
    assert.equal(pressKeys(decade, ["ArrowLeft"]), "2020–2029: year-2026");
  });

  await it("takes the focus from a year to its months and from a month to its days", () => {
    const year: CalendarProps = {
      defaultValue: "2026-04-30",
      defaultView: "year",
      todayDate: "2026-06-17",
    };
    assert.equal(pressKeys(year, ["Enter"]), "April 2026: day-2026-04-30", "the selected day");
    // April 30 is also shown in May, but it is no day of that month.
    assert.equal(pressKeys(year, ["ArrowRight", "Enter"]), "May 2026: day-2026-05-01");
    assert.equal(
      pressKeys(year, ["ArrowRight", "ArrowRight", "Enter"]),
      "June 2026: day-2026-06-17",
    );
    assert.equal(
      pressKeys({ ...year, minDate: "2026-04-10", defaultValue: null }, ["ArrowUp", "Enter"]),
      "April 2026: day-2026-04-10",
      "the first day that can be chosen",
    );
    assert.equal(
      pressKeys({ ...year, defaultView: "decade" }, ["ArrowRight", "Enter"]),
      "2027: month-3",
      "the same month of that year",
    );
    assert.equal(
      pressKeys({ ...year, defaultView: "decade" }, ["ArrowRight", "Enter", "Enter", "ArrowRight"]),
      "April 2027: day-2027-04-02",
    );
  });

  await it("leaves the focus where it is when a month is chosen without it", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement("input", { "data-testid": "field" }),
        createElement(Calendar, {
          defaultValue: "2026-05-15",
          defaultView: "year",
          testId: "aside",
        }),
      ),
    );
    try {
      act(() => {
        tree.getByTestId("field").focus();
        tree.getByTestId("aside-month-6").click();
      });
      assert.ok(tree.getByTestId("aside-title").textContent.includes("July 2026"));
      assert.equal(document.activeElement?.getAttribute("data-testid"), "field");
    } finally {
      tree.unmount();
    }
  });

  await it("highlights todayDate with indicator and jumps/selects via showTodayButton", () => {
    let selected: string | null = null;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Calendar, {
          defaultValue: "2026-01-10",
          todayDate: "2026-04-18",
          showTodayButton: true,
          testId: "today-cal",
          onSelectDate: (iso) => {
            selected = iso;
          },
        }),
      ),
    );

    try {
      assert.ok(tree.getByTestId("today-cal-title").textContent.includes("January 2026"));

      act(() => {
        tree.getByTestId("today-cal-today").click();
      });

      assert.equal(selected, "2026-04-18");
      assert.ok(tree.getByTestId("today-cal-title").textContent.includes("April 2026"));
      const todayCell = tree.getByTestId("today-cal-day-2026-04-18");
      assert.equal(todayCell.getAttribute("aria-label"), "2026-04-18 (Today)");
      assert.equal(tree.getByTestId("today-cal-today-dot").getAttribute("aria-hidden"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly during SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Calendar, { year: 2026, month: 0, value: "2026-01-12" }),
      ),
    );
    assert.ok(html.includes("January 2026"));

    const nonGregorianHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Calendar, { locale: "ja-JP", calendar: "japanese", value: "2026-06-15" }),
      ),
    );
    assert.ok(nonGregorianHtml.includes('role="grid"'));
  });

  await it("selects once per Enter, keeps focus across month edges, and marks today with aria-current", () => {
    const selections: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Calendar, {
          defaultValue: "2026-03-31",
          todayDate: "2026-03-30",
          disabledDates: ["2026-03-29"],
          testId: "kb-cal",
          onSelectDate: (iso) => {
            selections.push(iso);
          },
        }),
      ),
    );

    try {
      const lastDay = tree.getByTestId("kb-cal-day-2026-03-31");
      assert.equal(lastDay.getAttribute("tabindex"), "0");
      DomTestController.dispatchKey(lastDay, "Enter");
      assert.deepEqual(selections, ["2026-03-31"]);

      assert.equal(tree.getByTestId("kb-cal-day-2026-03-30").getAttribute("aria-current"), "date");

      // Disabled days stay reachable by arrow keys (aria-disabled, not natively disabled).
      const disabledDay = tree.getByTestId("kb-cal-day-2026-03-29");
      assert.equal(disabledDay.getAttribute("aria-disabled"), "true");
      assert.equal(disabledDay.hasAttribute("disabled"), false);
      act(() => {
        disabledDay.click();
      });
      assert.deepEqual(selections, ["2026-03-31"]);

      act(() => {
        lastDay.focus();
      });
      DomTestController.dispatchKey(lastDay, "ArrowRight");
      assert.ok(tree.getByTestId("kb-cal-title").textContent.includes("April 2026"));
      assert.equal(document.activeElement?.getAttribute("data-testid"), "kb-cal-day-2026-04-01");
    } finally {
      tree.unmount();
    }
  });

  await it("keeps a tab stop in the grid after navigating away from the focused month", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Calendar, { defaultValue: "2026-03-15", testId: "tab-cal" }),
      ),
    );

    try {
      act(() => {
        tree.getByTestId("tab-cal-next").click();
      });
      assert.ok(tree.getByTestId("tab-cal-title").textContent.includes("April 2026"));
      const tabStops = tree
        .queryAll('[data-testid^="tab-cal-day-"]')
        .filter((node) => node.getAttribute("tabindex") === "0");
      assert.equal(tabStops.length, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("lets only its title get narrower beside the arrows", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Calendar, { value: "2026-09-14", testId: "cal" }),
      ),
    );
    try {
      const shrinks = ["cal-prev", "cal-title", "cal-next"].map((id) => {
        const button = view.getByTestId(id);
        return [button.style.flexShrink, button.parentElement?.style.flexShrink];
      });
      assert.deepEqual(shrinks, [
        ["0", "0"],
        ["1", "1"],
        ["0", "0"],
      ]);
    } finally {
      view.unmount();
    }
  });

  await it("keeps the room of its days in brands with more padding", () => {
    assert.equal(readRoom(4), readRoom(8));
  });

  await it("extends TemporalModel and TemporalController with CalendarGridBuilder state management", () => {
    const model = new CalendarModel({
      defaultValue: "2026-03-15",
      todayDate: "2026-03-10",
      firstDayOfWeek: 1,
      disabledDates: ["2026-03-20"],
      minDate: "2026-03-01",
      maxDate: "2026-04-10",
    });
    const controller = new CalendarController(model);

    assert.ok(model instanceof TemporalModel);
    assert.ok(controller instanceof TemporalController);
    assert.equal(controller.getState().headerLabel, "March 2026");
    assert.equal(controller.getState().grid.cells.length, 42);
    assert.equal(controller.getState().weekRows.length, 6);
    assert.equal(controller.selectCalendarDate("2026-03-20"), false);
    assert.equal(controller.selectCalendarDate("2026-03-21"), true);
    assert.equal(controller.getState().selectedIso, "2026-03-21");

    controller.drillUp();
    assert.equal(controller.getState().activeView, "year");
    assert.equal(controller.getState().grid.cells.length, 12);

    controller.drillUp();
    assert.equal(controller.getState().activeView, "decade");
    assert.equal(controller.getState().headerLabel, "2020–2029");

    controller.drillUp();
    assert.equal(controller.getState().activeView, "month");

    controller.handleDayKeyDown(
      "2026-03-31",
      { key: "ArrowRight", preventDefault: () => undefined, stopPropagation: () => undefined },
      { isRtl: false, dayNodes: new Map() },
    );
    assert.equal(controller.getState().focusedIso, "2026-04-01");
    assert.equal(controller.getState().viewMonth, 3);
  });

  await it("starts at today, or at the nearest day that can be chosen", () => {
    const base = { todayDate: "2026-03-15", firstDayOfWeek: 0 } as const;

    assert.deepEqual(startOf(base), ["March 2026", "2026-03-15"]);
    assert.deepEqual(startOf({ ...base, maxDate: "2008-06-30" }), ["June 2008", "2008-06-30"]);
    assert.deepEqual(startOf({ ...base, minDate: "2027-01-10" }), ["January 2027", "2027-01-10"]);
    // A selection and a month from outside come first.
    assert.deepEqual(startOf({ ...base, maxDate: "2008-06-30", defaultValue: "2005-02-03" }), [
      "February 2005",
      "2005-02-03",
    ]);
    assert.deepEqual(startOf({ ...base, year: 2026, month: 5 }), ["June 2026", "2026-06-01"]);
  });

  await it("focuses the current day when it appears with autoFocus", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Calendar, { autoFocus: true, todayDate: "2026-03-15", testId: "focus-cal" }),
      ),
    );

    try {
      assert.ok(document.activeElement === tree.getByTestId("focus-cal-day-2026-03-15"));
    } finally {
      tree.unmount();
    }
  });

  await it("writes the same days in every time zone", () => {
    for (const timeZone of [undefined, "UTC", "Pacific/Pago_Pago", "Pacific/Auckland"]) {
      assert.deepEqual(readJanuary("en-US", timeZone), ["January 2026", "1", "15", "31"]);
      assert.deepEqual(readJanuary("de-DE", timeZone), ["Januar 2026", "1", "15", "31"]);
    }
  });

  await it("takes today from the time zone of the configuration", (context) => {
    context.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2026, 11, 31, 11, 30) });
    assert.equal(resolveTodayIso(undefined, "Pacific/Kiritimati"), "2027-01-01");
    assert.equal(resolveTodayIso(undefined, "Pacific/Pago_Pago"), "2026-12-31");
    assert.equal(resolveTodayIso("2026-03-15", "Pacific/Kiritimati"), "2026-03-15");
    assert.equal(resolveTodayIso(undefined, "Nowhere"), resolveTodayIso(undefined));

    const tree = DomTestController.renderWeb(newYearIn("Pacific/Kiritimati"));
    const readToday = (): string | null | undefined =>
      tree.query('[aria-current="date"]')?.getAttribute("data-testid");
    try {
      assert.equal(readToday(), "zone-day-2027-01-01");
      tree.rerender(newYearIn("Pacific/Pago_Pago"));
      assert.equal(readToday(), "zone-day-2026-12-31");

      // A page can stay open over midnight, also without another render.
      context.mock.timers.setTime(Date.UTC(2027, 0, 1, 11, 30));
      act(() => {
        tree.getByTestId("zone-today").click();
      });
      assert.equal(readToday(), "zone-day-2027-01-01");
      context.mock.timers.setTime(Date.UTC(2027, 0, 2, 11, 30));
      tree.rerender(newYearIn("Pacific/Pago_Pago"));
      assert.equal(readToday(), "zone-day-2027-01-02");
    } finally {
      tree.unmount();
    }
  });

  await it("moves by one month with PageUp and PageDown, also at the end of a month", () => {
    assert.equal(focusAfter("2026-03-15", "PageDown"), "2026-04-15");
    assert.equal(focusAfter("2026-01-15", "PageUp"), "2025-12-15");
    assert.equal(focusAfter("2026-01-31", "PageDown"), "2026-02-28");
    assert.equal(focusAfter("2028-01-30", "PageDown"), "2028-02-29");
    assert.equal(focusAfter("2026-05-31", "PageDown"), "2026-06-30");
    assert.equal(focusAfter("2026-03-31", "PageUp"), "2026-02-28");
    assert.equal(focusAfter("2026-12-31", "PageUp"), "2026-11-30");
    assert.equal(focusAfter("2026-12-31", "PageDown"), "2027-01-31");
  });

  await it("can be disabled as a whole", () => {
    const heard: string[] = [];
    const render = (disabled: boolean, view: "decade" | "month" | "year" = "month") =>
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", interaction: { disabledOpacity: 0.3 } } },
        createElement(Calendar, {
          defaultValue: "2026-03-15",
          disabled,
          disabledDates: ["2026-03-20"],
          onMonthChange: () => {
            heard.push("month");
          },
          onSelectDate: (isoDate) => {
            heard.push(isoDate);
          },
          onViewChange: () => {
            heard.push("view");
          },
          showTodayButton: true,
          testId: "off",
          view,
        }),
      );
    const tree = DomTestController.renderWeb(render(true));
    try {
      const { style } = tree.getByTestId("off");
      const blocked = tree.getByTestId("off-day-2026-03-20");
      assert.equal(style.opacity, "0.3");
      assert.equal(blocked.style.opacity, "1", "it is faded as a part of the calendar");
      for (const view of ["month", "year", "decade"] as const) {
        tree.rerender(render(true, view));
        const buttons = [...tree.container.querySelectorAll("button")];
        assert.ok(buttons.length > 10);
        for (const button of buttons) {
          assert.equal(button.disabled, true, button.outerHTML.slice(0, 80));
          act(() => {
            button.click();
          });
        }
      }
      assert.deepEqual(heard, []);

      tree.rerender(render(false));
      assert.equal(style.opacity, "");
      assert.equal(tree.getByTestId("off-day-2026-03-20").style.opacity, "0.3");
      act(() => {
        tree.getByTestId("off-day-2026-03-16").click();
      });
      assert.deepEqual(heard, ["2026-03-16"]);
    } finally {
      tree.unmount();
    }
  });
});
