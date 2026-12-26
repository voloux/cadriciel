import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { TemporalController, TemporalModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  DatePicker,
  DatePickerController,
  DatePickerModel,
} from "../../../../dist/components/date-picker/index.js";

function setInputValue(element: HTMLElement, nextValue: string): void {
  if (!(element instanceof HTMLInputElement)) {
    throw new TypeError("Expected HTMLInputElement");
  }
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(element, nextValue);
  const propsKey = Object.keys(element).find((key) => key.startsWith("__reactProps$"));
  if (propsKey === undefined) {
    throw new Error("React props not found on element");
  }
  const reactProps: unknown = Reflect.get(element, propsKey);
  if (typeof reactProps === "object" && reactProps !== null && "onChange" in reactProps) {
    const handler: unknown = Reflect.get(reactProps, "onChange");
    if (typeof handler === "function") {
      act(() => {
        Reflect.apply(handler, undefined, [{ target: element, currentTarget: element }]);
      });
    }
  }
}

await describe("DatePicker", async () => {
  await it("opens anchored calendar, selects date, and supports Today/Clear actions", () => {
    const changes: Array<string | null> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DatePicker, {
          defaultValue: "2026-03-10",
          todayDate: "2026-03-22",
          testId: "dp",
          onChange: (next) => {
            changes.push(next);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("dp-trigger");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");

      act(() => {
        trigger.click();
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "true");

      act(() => {
        tree.getByTestId("dp-calendar-day-2026-03-18").click();
      });
      assert.equal(changes[0], "2026-03-18");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");

      act(() => {
        trigger.click();
      });
      act(() => {
        tree.getByTestId("dp-today").click();
      });
      assert.equal(changes[1], "2026-03-22");

      act(() => {
        trigger.click();
      });
      act(() => {
        tree.getByTestId("dp-clear").click();
      });
      assert.equal(changes[2], null);
    } finally {
      tree.unmount();
    }
  });

  await it("supports keyboard open (ArrowDown) and close (Escape)", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DatePicker, { placeholder: "Pick a date", testId: "kb-dp" }),
      ),
    );

    try {
      const input = tree.getByTestId("kb-dp-input");
      const trigger = tree.getByTestId("kb-dp-trigger");
      DomTestController.dispatchKey(input, "ArrowDown");
      assert.equal(trigger.getAttribute("aria-expanded"), "true");

      DomTestController.dispatchKey(input, "Escape");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("selects quick-select preset chips inside the calendar popover", () => {
    const changes: Array<string | null> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DatePicker, {
          defaultValue: "2026-03-10",
          presets: [
            { label: "Next Week", value: "2026-03-17" },
            { label: "Month End", value: "2026-03-31" },
          ],
          testId: "preset-dp",
          onChange: (next) => {
            changes.push(next);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("preset-dp-trigger");
      act(() => {
        trigger.click();
      });

      const presetsRow = tree.getByTestId("preset-dp-presets");
      assert.equal(presetsRow.children.length, 2);

      act(() => {
        tree.getByTestId("preset-dp-preset-month-end").click();
      });
      assert.equal(changes[0], "2026-03-31");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("shows the calendar in a sheet at the bottom edge on phones, as wide as the sheet", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", layout: { adaptivePresentation: "native-style" } } },
        createElement(DatePicker, { defaultValue: "2026-03-10", testId: "sheet" }),
      ),
    );
    try {
      act(() => {
        tree.getByTestId("sheet-trigger").click();
      });
      const grid = tree.query('[role="grid"]');
      assert.ok(grid !== null);
      const placed = tree
        .queryAll("div")
        .find((node) => node.style.position === "fixed" && node.contains(grid));
      assert.ok(placed !== undefined);
      assert.equal(placed.style.bottom, "0px");
      const widths: string[] = [];
      for (let node = grid.parentElement; node !== null && node !== placed;) {
        widths.push(node.style.width);
        node = node.parentElement;
      }
      assert.ok(widths.includes("100%"), widths.join(" "));
      assert.ok(!widths.some((width) => /^\d+px$/u.test(width)), widths.join(" "));
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly during SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DatePicker, { value: "2026-05-01" }),
      ),
    );
    assert.ok(html.includes("2026-05-01"));
  });

  await it("opens with Enter on the trigger and rejects typed disabled dates", () => {
    const changes: Array<string | null> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DatePicker, {
          defaultValue: "2026-03-10",
          disabledDates: ["2026-03-12"],
          testId: "en-dp",
          onChange: (next) => {
            changes.push(next);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("en-dp-trigger");
      DomTestController.dispatchKey(trigger, "Enter");
      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      DomTestController.dispatchKey(trigger, "Escape");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");

      const input = tree.getByTestId("en-dp-input");
      setInputValue(input, "2026-03-12");
      assert.deepEqual(changes, []);
      setInputValue(input, "2026-03-13");
      assert.deepEqual(changes, ["2026-03-13"]);
    } finally {
      tree.unmount();
    }
  });

  await it("extends TemporalModel and TemporalController for date-picker state management", () => {
    const model = new DatePickerModel({
      defaultValue: "2026-03-10",
      todayDate: "2026-03-22",
      disabledDates: ["2026-03-12"],
    });
    const controller = new DatePickerController(model);

    assert.ok(model instanceof TemporalModel);
    assert.ok(controller instanceof TemporalController);
    assert.equal(controller.getState().selectedIso, "2026-03-10");
    assert.equal(controller.commitDate("2026-03-12"), false);
    assert.equal(controller.commitDate("2026-03-18"), true);
    assert.equal(controller.getState().selectedIso, "2026-03-18");

    controller.openOverlay();
    assert.equal(controller.getState().open, true);
    controller.closeOverlay();
    assert.equal(controller.getState().open, false);
  });

  await it("defaults segmented input mode from config.defaults.date.segmented", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { date: { segmented: true } } } },
        createElement(DatePicker, { defaultValue: "2026-03-15", testId: "cfg-seg" }),
      ),
    );
    assert.ok(html.includes('role="spinbutton"'));
  });

  await it("moves the focus into the calendar and back to where the keyboard was", () => {
    const picks: Array<string | null> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DatePicker, {
          testId: "focus-dp",
          todayDate: "2026-03-15",
          onChange: (next) => {
            picks.push(next);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("focus-dp-trigger");
      act(() => {
        trigger.click();
      });
      const today = tree.getByTestId("focus-dp-calendar-day-2026-03-15");
      assert.ok(document.activeElement === today);
      DomTestController.dispatchKey(today, "ArrowRight");
      const next = tree.getByTestId("focus-dp-calendar-day-2026-03-16");
      assert.ok(document.activeElement === next);
      DomTestController.dispatchKey(next, "Enter");
      assert.deepEqual(picks, ["2026-03-16"]);
      assert.ok(document.activeElement === trigger);

      const input = tree.getByTestId("focus-dp-input");
      act(() => {
        input.focus();
      });
      DomTestController.dispatchKey(input, "ArrowDown");
      const chosen = tree.getByTestId("focus-dp-calendar-day-2026-03-16");
      assert.ok(document.activeElement === chosen);
      DomTestController.dispatchKey(chosen, "Escape");
      assert.ok(document.activeElement === input);
    } finally {
      tree.unmount();
    }
  });

  await it("takes today from the time zone of the configuration", (context) => {
    context.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2026, 11, 31, 11, 30) });
    const changes: Array<string | null> = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { defaults: { date: { timeZone: "Pacific/Kiritimati" } } } },
        createElement(DatePicker, {
          testId: "zone",
          onChange: (next) => {
            changes.push(next);
          },
        }),
      ),
    );
    try {
      act(() => {
        tree.getByTestId("zone-trigger").click();
      });
      act(() => {
        tree.getByTestId("zone-today").click();
      });
      assert.deepEqual(changes, ["2027-01-01"]);
    } finally {
      tree.unmount();
    }
  });

  await it("offers no shortcut to a day outside of its limits", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DatePicker, {
          maxDate: "2008-06-30",
          presets: [
            { label: "Start", value: "2008-01-01" },
            { label: "Later", value: "2009-01-01" },
          ],
          testId: "limits",
          todayDate: "2026-03-15",
        }),
      ),
    );

    try {
      act(() => {
        tree.getByTestId("limits-trigger").click();
      });
      assert.equal(tree.getByTestId("limits-today").hasAttribute("disabled"), true);
      assert.equal(tree.getByTestId("limits-preset-start").hasAttribute("disabled"), false);
      assert.equal(tree.getByTestId("limits-preset-later").hasAttribute("disabled"), true);
      assert.ok(tree.getByTestId("limits-calendar-title").textContent.includes("June 2008"));
    } finally {
      tree.unmount();
    }
  });
});
