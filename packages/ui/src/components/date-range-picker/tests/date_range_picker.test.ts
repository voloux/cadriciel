import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useEffect, useState } from "react";

import { DomTestController } from "@voloux/test-utils";
import { TemporalController, TemporalModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  DateRangePicker,
  DateRangePickerController,
  DateRangePickerModel,
} from "../../../../dist/components/date-range-picker/index.js";

import type { ReactElement } from "react";

import type { DateRangeValue } from "../../../../dist/components/date-range-picker/index.js";

/** A picker whose range is kept by the app, which can also set it by itself. */
function useControlledPicker(props: {
  readonly initial: DateRangeValue;
  readonly app: { setRange: (range: DateRangeValue) => void };
}): ReactElement {
  const [value, setValue] = useState(props.initial);
  useEffect(() => {
    Object.assign(props.app, { setRange: setValue });
  }, [props.app]);
  return createElement(DateRangePicker, { value, onChange: setValue, testId: "range" });
}

await describe("DateRangePicker", async () => {
  await it("goes to a range that the app sets, but never away from what the user chooses", () => {
    const app = { setRange: (_range: DateRangeValue): void => {} };
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(useControlledPicker, {
          initial: { start: "2026-01-10", end: "2026-01-12" },
          app,
        }),
      ),
    );
    const setRange = (start: string | null, end: string | null): string => {
      act(() => {
        app.setRange({ start, end });
      });
      return tree.getByTestId("range-left-title").textContent;
    };
    const press = (part: string): string => {
      act(() => {
        tree.getByTestId(`range-${part}`).click();
      });
      return tree.getByTestId("range-left-title").textContent;
    };
    try {
      assert.equal(setRange("2026-08-10", "2026-08-12"), "August 2026");
      assert.equal(tree.getByTestId("range-right-title").textContent, "September 2026");
      assert.equal(setRange("2026-09-20", "2026-10-05"), "August 2026", "its start is on screen");
      assert.equal(setRange("2026-06-01", "2026-08-02"), "August 2026", "its end is on screen");
      assert.equal(setRange(null, null), "August 2026");

      press("right-day-2026-09-08");
      press("next");
      press("next");
      assert.equal(press("next"), "November 2026");
      assert.equal(press("right-day-2026-12-20"), "November 2026", "the start is far away");
      assert.equal(press("right-day-2027-01-05"), "November 2026", "a day of the next month");
      assert.equal(setRange("2025-12-30", null), "December 2025");
    } finally {
      tree.unmount();
    }
  });

  await it("renders linked dual months and automatically swaps inverted start/end selection", () => {
    const updates: DateRangeValue[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DateRangePicker, {
          referenceDate: "2026-03-15",
          testId: "drp",
          onChange: (next) => {
            updates.push(next);
          },
        }),
      ),
    );

    try {
      assert.ok(tree.getByTestId("drp-left-title").textContent.includes("March 2026"));
      assert.ok(tree.getByTestId("drp-right-title").textContent.includes("April 2026"));

      act(() => {
        tree.getByTestId("drp-left-day-2026-03-20").click();
      });
      assert.deepEqual(updates[0], { start: "2026-03-20", end: null });

      act(() => {
        tree.getByTestId("drp-left-day-2026-03-10").click();
      });
      assert.deepEqual(updates[1], { start: "2026-03-10", end: "2026-03-20" });
    } finally {
      tree.unmount();
    }
  });

  await it("applies Last 7 days and Last 30 days preset shortcuts", () => {
    const updates: DateRangeValue[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DateRangePicker, {
          referenceDate: "2026-03-31",
          testId: "preset-drp",
          onChange: (next) => {
            updates.push(next);
          },
        }),
      ),
    );

    try {
      act(() => {
        tree.getByTestId("preset-drp-preset-last-7-days").click();
      });
      assert.deepEqual(updates[0], { start: "2026-03-25", end: "2026-03-31" });

      act(() => {
        tree.getByTestId("preset-drp-preset-last-30-days").click();
      });
      assert.deepEqual(updates[1], { start: "2026-03-02", end: "2026-03-31" });
    } finally {
      tree.unmount();
    }
  });

  await it("supports interactive month/year quick-jump and Today/Clear footer actions", () => {
    const updates: DateRangeValue[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DateRangePicker, {
          defaultValue: { start: "2026-03-10", end: "2026-03-20" },
          referenceDate: "2026-03-15",
          testId: "footer-drp",
          onChange: (next) => {
            updates.push(next);
          },
        }),
      ),
    );

    try {
      act(() => {
        tree.getByTestId("footer-drp-clear").click();
      });
      assert.deepEqual(updates[0], { start: null, end: null });

      act(() => {
        tree.getByTestId("footer-drp-today").click();
      });
      assert.deepEqual(updates[1], { start: "2026-03-15", end: "2026-03-15" });

      act(() => {
        tree.getByTestId("footer-drp-left-title").click();
      });
      const months = tree.getByTestId("footer-drp-left-year-grid");
      assert.equal(months.querySelectorAll('[role="row"] > [role="gridcell"]').length, 12);
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly during SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DateRangePicker, { referenceDate: "2026-06-15" }),
      ),
    );
    assert.ok(html.includes("June 2026"));
    assert.ok(html.includes("July 2026"));
  });

  await it("clamps preset ranges to minDate", () => {
    const updates: DateRangeValue[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DateRangePicker, {
          referenceDate: "2026-03-31",
          minDate: "2026-03-28",
          testId: "clamp-drp",
          onChange: (next) => {
            updates.push(next);
          },
        }),
      ),
    );

    try {
      act(() => {
        tree.getByTestId("clamp-drp-preset-last-7-days").click();
      });
      assert.deepEqual(updates, [{ start: "2026-03-28", end: "2026-03-31" }]);
    } finally {
      tree.unmount();
    }
  });

  await it("extends TemporalModel and TemporalController for linked range management", () => {
    const model = new DateRangePickerModel({ referenceDate: "2026-03-15", minDate: "2026-03-10" });
    const controller = new DateRangePickerController(model);

    assert.ok(model instanceof TemporalModel);
    assert.ok(controller instanceof TemporalController);
    assert.equal(controller.getState().leftTitle, "March 2026");
    assert.equal(controller.getState().rightTitle, "April 2026");

    controller.selectRangeDate("2026-03-20", { nonInteractive: false });
    assert.deepEqual(controller.getState().range, { start: "2026-03-20", end: null });

    controller.selectRangeDate("2026-03-12", { nonInteractive: false });
    assert.deepEqual(controller.getState().range, { start: "2026-03-12", end: "2026-03-20" });

    controller.shiftMonths(1, { disabled: false });
    assert.equal(controller.getState().leftTitle, "April 2026");
    assert.equal(controller.getState().rightTitle, "May 2026");
  });

  await it("ignores the click that ends a drag over days, but not the next one", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const controller = new DateRangePickerController({ referenceDate: "2026-03-15" });
    const drag = (): void => {
      controller.handleDayPointerDown("2026-03-10", false);
      controller.handleDayPointerEnter("2026-03-12", { nonInteractive: false });
      controller.handleDayPointerUp("2026-03-12", { nonInteractive: false });
    };

    drag();
    controller.selectRangeDate("2026-03-12", { nonInteractive: false });
    assert.deepEqual(controller.getState().range, { start: "2026-03-10", end: "2026-03-12" });

    // Browsers click neither of two days when the mouse is pressed on one and released on another.
    drag();
    context.mock.timers.tick(1);
    controller.selectRangeDate("2026-03-20", { nonInteractive: false });
    assert.deepEqual(controller.getState().range, { start: "2026-03-20", end: null });

    drag();
    controller.handleDayPointerDown("2026-03-20", false);
    controller.selectRangeDate("2026-03-20", { nonInteractive: false });
    assert.deepEqual(controller.getState().range, { start: "2026-03-20", end: null });
  });

  await it("counts its presets from today in the time zone of the configuration", (context) => {
    context.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2026, 11, 31, 11, 30) });
    const updates: DateRangeValue[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { defaults: { date: { timeZone: "Pacific/Kiritimati" } } } },
        createElement(DateRangePicker, {
          testId: "zone",
          onChange: (next) => {
            updates.push(next);
          },
        }),
      ),
    );
    try {
      act(() => {
        tree.getByTestId("zone-preset-last-7-days").click();
      });
      act(() => {
        tree.getByTestId("zone-today").click();
      });
      assert.deepEqual(updates, [
        { start: "2026-12-26", end: "2027-01-01" },
        { start: "2027-01-01", end: "2027-01-01" },
      ]);

      // Pressed again a day later, on a page that has stayed open.
      context.mock.timers.setTime(Date.UTC(2027, 0, 1, 11, 30));
      act(() => {
        tree.getByTestId("zone-preset-last-7-days").click();
      });
      act(() => {
        tree.getByTestId("zone-today").click();
      });
      assert.deepEqual(updates.slice(2), [
        { start: "2026-12-27", end: "2027-01-02" },
        { start: "2027-01-02", end: "2027-01-02" },
      ]);
    } finally {
      tree.unmount();
    }
  });

  await it("offers the part of a preset that its limits allow", () => {
    const updates: DateRangeValue[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DateRangePicker, {
          minDate: "2027-01-10",
          presets: [
            { id: "past", label: "Past", start: "2026-01-01", end: "2026-12-31" },
            { id: "january", label: "January", start: "2027-01-01", end: "2027-01-31" },
          ],
          referenceDate: "2026-03-15",
          testId: "limits",
          onChange: (next) => {
            updates.push(next);
          },
        }),
      ),
    );

    try {
      assert.ok(tree.getByTestId("limits-left-title").textContent.includes("January 2027"));
      assert.equal(tree.getByTestId("limits-preset-past").hasAttribute("disabled"), true);
      const january = tree.getByTestId("limits-preset-january");
      act(() => {
        january.click();
      });
      assert.deepEqual(updates, [{ start: "2027-01-10", end: "2027-01-31" }]);
      assert.equal(january.getAttribute("aria-pressed"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("leaves nothing to reach or to press while it is disabled, and fades once", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", interaction: { disabledOpacity: 0.4 } } },
        createElement(DateRangePicker, {
          disabled: true,
          referenceDate: "2026-03-15",
          testId: "off",
        }),
      ),
    );
    try {
      const active = [...tree.container.querySelectorAll("button")].filter(
        (button) => !button.disabled,
      );
      assert.equal(active.length, 0, active[0]?.outerHTML.slice(0, 80));
      let opacity = 1;
      for (
        let element: HTMLElement | null = tree.getByTestId("off-left-day-2026-03-15");
        element !== null;
        element = element.parentElement
      ) {
        opacity *= Number(element.style.opacity === "" ? 1 : element.style.opacity);
      }
      assert.equal(opacity, 0.4);
    } finally {
      tree.unmount();
    }
  });
});
