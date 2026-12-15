import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchKey, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Calendar } from "../../../../dist/components/calendar/index.js";

await describe("Calendar", async () => {
  await it("respects config.defaults.date.firstDayOfWeek and selects dates", () => {
    let selected: string | null = null;
    const tree = renderWeb(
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

  await it("supports month -> year -> decade drill-down and keyboard navigation", () => {
    let selected: string | null = null;
    const tree = renderWeb(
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
      assert.equal(tree.getByTestId("drill-cal-year-grid").children.length, 12);

      act(() => {
        tree.getByTestId("drill-cal-title").click();
      });
      assert.equal(tree.getByTestId("drill-cal-decade-grid").children.length, 12);

      act(() => {
        tree.getByTestId("drill-cal-year-2027").click();
      });
      act(() => {
        tree.getByTestId("drill-cal-month-5").click();
      });
      assert.ok(tree.getByTestId("drill-cal-title").textContent.includes("June 2027"));

      const dayBtn = tree.getByTestId("drill-cal-day-2027-06-01");
      dispatchKey(dayBtn, "Enter");
      assert.equal(selected, "2027-06-01");
    } finally {
      tree.unmount();
    }
  });

  await it("highlights todayDate with indicator and jumps/selects via showTodayButton", () => {
    let selected: string | null = null;
    const tree = renderWeb(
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
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Calendar, { year: 2026, month: 0, value: "2026-01-12" }),
      ),
    );
    assert.ok(html.includes("January 2026"));
  });
});
