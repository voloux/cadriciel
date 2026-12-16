import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchKey, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { DatePicker } from "../../../../dist/components/date-picker/index.js";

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
    const tree = renderWeb(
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
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(DatePicker, { placeholder: "Pick a date", testId: "kb-dp" }),
      ),
    );

    try {
      const input = tree.getByTestId("kb-dp-input");
      const trigger = tree.getByTestId("kb-dp-trigger");
      dispatchKey(input, "ArrowDown");
      assert.equal(trigger.getAttribute("aria-expanded"), "true");

      dispatchKey(input, "Escape");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("selects quick-select preset chips inside the calendar popover", () => {
    const changes: Array<string | null> = [];
    const tree = renderWeb(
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

  await it("renders cleanly during SSR", () => {
    const html = renderSsr(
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
    const tree = renderWeb(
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
      dispatchKey(trigger, "Enter");
      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      dispatchKey(trigger, "Escape");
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
});
