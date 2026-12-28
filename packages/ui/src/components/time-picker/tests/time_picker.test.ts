import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { TemporalController, TemporalModel } from "@voloux/ui/core";
import { VolouxI18nProvider } from "@voloux/ui/i18n";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  TimePicker,
  TimePickerController,
  TimePickerModel,
} from "../../../../dist/components/time-picker/index.js";

import type { ReactElement } from "react";

import type { TimeValue } from "../../../../dist/components/time-picker/index.js";

/** The texts of `element` in an app of the given language. */
function textsIn(locale: string, element: ReactElement): string {
  const html = DomTestController.renderSsr(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated" } },
      createElement(VolouxI18nProvider, { locale }, element),
    ),
  );
  return html.replaceAll(/<style.*?<\/style>/gsu, "").replaceAll(/<[^>]*>/gu, " ");
}

await describe("TimePicker", async () => {
  await it("steps hours, minutes (with minuteStep), seconds, and toggles AM/PM", () => {
    const changes: TimeValue[] = [];
    const tree = DomTestController.renderWeb(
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
    const tree = DomTestController.renderWeb(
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
      DomTestController.dispatchKey(tree.getByTestId("kb-tp-hours"), "ArrowUp");
      assert.deepEqual(changes[0], { hours: 0, minutes: 0, seconds: 0 });

      DomTestController.dispatchKey(tree.getByTestId("kb-tp-minutes"), "ArrowDown");
      assert.deepEqual(changes[1], { hours: 23, minutes: 55, seconds: 0 });
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly during SSR", () => {
    const html = DomTestController.renderSsr(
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

  await it("writes its digits and the two halves of the day in the language of the app", () => {
    const afternoon = { hours: 15, minutes: 7, hourFormat: "12" } as const;
    const english = textsIn("en-US", createElement(TimePicker, afternoon));
    assert.match(english, /03[^0-9]*07[^A]*AM\s*PM/u);
    const arabic = textsIn("ar-EG", createElement(TimePicker, afternoon));
    assert.match(arabic, /\u0660\u0663[^0-9]*\u0660\u0667/u);
    assert.doesNotMatch(arabic, /AM|PM/u);
    const japanese = textsIn("ar-EG", createElement(TimePicker, { ...afternoon, locale: "ja-JP" }));
    assert.match(japanese, /03[^0-9]*07[^\u5348]*\u5348\u524D\s*\u5348\u5F8C/u);
    // A tag that is no language falls back to English.
    const unknown = textsIn("en-US", createElement(TimePicker, { ...afternoon, locale: "x" }));
    assert.match(unknown, /03[^0-9]*07[^A]*AM\s*PM/u);
  });

  await it("steps on click when hold-to-repeat scrubbing is disabled", () => {
    const changes: TimeValue[] = [];
    const tree = DomTestController.renderWeb(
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
      DomTestController.dispatchPointer(increment, "pointerdown");
      DomTestController.dispatchPointer(increment, "pointerup");
      act(() => {
        increment.click();
      });
      assert.equal(changes.length, 1);
      assert.equal(changes[0]?.minutes, 16);
    } finally {
      tree.unmount();
    }
  });

  await it("extends TemporalModel and TemporalController with wrap-around time state", () => {
    const model = new TimePickerModel({ hourFormat: "12", minuteStep: 15 });
    const controller = new TimePickerController(model);

    assert.ok(model instanceof TemporalModel);
    assert.ok(controller instanceof TemporalController);
    assert.equal(controller.getState().displayHour, 12);
    assert.equal(controller.getState().isPm, false);

    controller.stepHours(-1, { disabled: false });
    assert.equal(controller.getState().hours, 23);
    assert.equal(controller.getState().displayHour, 11);
    assert.equal(controller.getState().isPm, true);

    controller.setPeriod("AM", { disabled: false });
    assert.equal(controller.getState().hours, 11);
    assert.equal(controller.getState().isPm, false);
  });
});
