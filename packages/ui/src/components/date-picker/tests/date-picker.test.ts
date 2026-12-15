import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchKey, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { DatePicker } from "../../../../dist/components/date-picker/index.js";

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
});
