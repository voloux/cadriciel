import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchKey, dispatchPointer, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { TimePicker } from "../../../../dist/components/time-picker/index.js";

import type { TimeValue } from "../../../../dist/components/time-picker/index.js";

await describe("TimePicker", async () => {
  await it("steps hours, minutes (with minuteStep), seconds, and toggles AM/PM", () => {
    const changes: TimeValue[] = [];
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TimePicker, {
          hours: 9,
          minutes: 15,
          seconds: 30,
          hourFormat: "12",
          minuteStep: 15,
          showSeconds: true,
          testId: "tp",
          onChange: (next) => {
            changes.push(next);
          },
        }),
      ),
    );

    try {
      assert.equal(tree.getByTestId("tp-hours").textContent, "09");
      assert.equal(tree.getByTestId("tp-minutes").textContent, "15");
      assert.equal(tree.getByTestId("tp-seconds").textContent, "30");
      assert.equal(tree.getByTestId("tp-period-am").getAttribute("aria-pressed"), "true");
      assert.equal(tree.getByTestId("tp-period-pm").getAttribute("aria-pressed"), "false");

      act(() => {
        tree.getByTestId("tp-minutes-inc").click();
      });
      assert.deepEqual(changes[0], { hours: 9, minutes: 30, seconds: 30 });

      act(() => {
        tree.getByTestId("tp-period-am").click();
      });
      assert.equal(changes.length, 1);

      act(() => {
        tree.getByTestId("tp-period-pm").click();
      });
      assert.deepEqual(changes[1], { hours: 21, minutes: 15, seconds: 30 });
    } finally {
      tree.unmount();
    }
  });

  await it("supports keyboard stepping on spinbuttons", () => {
    const changes: TimeValue[] = [];
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TimePicker, {
          hours: 23,
          minutes: 0,
          hourFormat: "24",
          minuteStep: 5,
          testId: "kb-tp",
          onChange: (next) => {
            changes.push(next);
          },
        }),
      ),
    );

    try {
      dispatchKey(tree.getByTestId("kb-tp-hours"), "ArrowUp");
      assert.deepEqual(changes[0], { hours: 0, minutes: 0, seconds: 0 });

      dispatchKey(tree.getByTestId("kb-tp-minutes"), "ArrowDown");
      assert.deepEqual(changes[1], { hours: 23, minutes: 55, seconds: 0 });
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly during SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TimePicker, { hours: 14, minutes: 45, hourFormat: "12" }),
      ),
    );
    assert.ok(html.includes("02"));
    assert.ok(html.includes("45"));
    assert.ok(html.includes("PM"));
  });

  await it("steps on click when hold-to-repeat scrubbing is disabled", () => {
    const changes: TimeValue[] = [];
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", interaction: { scrubbing: { enabled: false } } } },
        createElement(TimePicker, {
          hours: 9,
          minutes: 15,
          testId: "noscrub-tp",
          onChange: (next) => {
            changes.push(next);
          },
        }),
      ),
    );

    try {
      const increment = tree.getByTestId("noscrub-tp-minutes-inc");
      dispatchPointer(increment, "pointerdown");
      dispatchPointer(increment, "pointerup");
      act(() => {
        increment.click();
      });
      assert.equal(changes.length, 1);
      assert.equal(changes[0]?.minutes, 16);
    } finally {
      tree.unmount();
    }
  });
});
