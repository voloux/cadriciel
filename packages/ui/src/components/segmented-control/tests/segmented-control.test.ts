import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { SegmentedControl } from "../../../../dist/components/segmented-control/index.js";

const VIEW_OPTIONS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

await describe("SegmentedControl", async () => {
  await it("switches selection on click and horizontal arrow keys", () => {
    const observed: string[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SegmentedControl, {
          ariaLabel: "Calendar range",
          options: VIEW_OPTIONS,
          defaultValue: "day",
          fullWidth: true,
          testId: "range-segment",
          onChange: (next: string) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const day = tree.getByTestId("range-segment-option-day");
      const week = tree.getByTestId("range-segment-option-week");
      const month = tree.getByTestId("range-segment-option-month");

      assert.equal(day.getAttribute("aria-checked"), "true");
      assert.equal(week.getAttribute("aria-checked"), "false");

      act(() => {
        day.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.equal(week.getAttribute("aria-checked"), "true");

      act(() => {
        month.click();
      });
      assert.equal(month.getAttribute("aria-checked"), "true");
      assert.deepEqual(observed, ["week", "month"]);
    } finally {
      tree.unmount();
    }
  });

  await it("renders indicator and options in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(SegmentedControl, {
          options: VIEW_OPTIONS,
          value: "week",
          testId: "ssr-segment",
        }),
      ),
    );
    assert.ok(html.includes('role="radiogroup"'));
    assert.ok(html.includes('aria-checked="true"'));
    assert.ok(html.includes("Week"));
  });

  await it("uses logical inset-inline-start for RTL indicator and respects layoutTransitions", () => {
    const rtlHtml = renderSsr(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "soft",
            layout: { direction: "rtl" },
            motion: { layoutTransitions: false },
          },
        },
        createElement(SegmentedControl, {
          options: VIEW_OPTIONS,
          value: "week",
          testId: "rtl-segment",
        }),
      ),
    );
    assert.ok(rtlHtml.includes("inset-inline-start:"));
    assert.ok(rtlHtml.includes("transition:none"));
  });
});
