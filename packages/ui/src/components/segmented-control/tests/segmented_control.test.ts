import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  SegmentedControl,
  SegmentedControlController,
  SegmentedControlModel,
} from "../../../../dist/components/segmented-control/index.js";

const VIEW_OPTIONS = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

function firePointer(element: Element, type: string, clientX: number, clientY = 0): void {
  act(() => {
    element.dispatchEvent(
      new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY }),
    );
  });
}

function rectOf(left: number, top: number, width: number, height: number): DOMRect {
  const right = left + width;
  const bottom = top + height;
  return { x: left, y: top, left, top, right, bottom, width, height, toJSON: () => ({}) };
}

function unanimatedControl(direction: "ltr" | "rtl"): ReturnType<typeof createElement> {
  return createElement(
    VolouxProvider,
    { config: { layout: { direction }, motion: { layoutTransitions: false } } },
    createElement(SegmentedControl, { options: VIEW_OPTIONS, value: "week", testId: "view" }),
  );
}

/** Where the pill is once the selected segment has been measured. */
async function measurePill(direction: "ltr" | "rtl"): Promise<object> {
  const tree = DomTestController.renderWeb(unanimatedControl(direction));
  try {
    const segment = tree.getByTestId("view-option-week");
    segment.getBoundingClientRect = () => rectOf(70, 4, 60, 32);
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 50);
      });
    });
    const pill = tree.getByTestId("view-indicator");
    const { left, transform, width, transition } = pill.style;
    return { isPartOfSegment: segment.contains(pill), left, transform, width, transition };
  } finally {
    tree.unmount();
  }
}

/** The padding of a segment, and the room beside its label that gives way before the label does. */
function roomBesideLabel(fullWidth: boolean): readonly [string, string | undefined] {
  const view = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      null,
      createElement(SegmentedControl, {
        ariaLabel: "Precision",
        defaultValue: "fine",
        fullWidth,
        options: [
          { value: "fine", label: "Fine (Alt)" },
          { value: "coarse", label: "Coarse (Shift)" },
        ],
        testId: "precision",
      }),
    ),
  );
  try {
    const segment = view.getByTestId("precision-option-coarse");
    const parts = [...segment.querySelectorAll("span")].filter(
      (node) => node.childElementCount === 0 && node.style.visibility !== "hidden",
    );
    const label = parts.find((node) => node.textContent !== "");
    const spacer = parts.find((node) => node.textContent === "");
    assert.ok(label !== undefined);
    assert.equal(label.style.overflow, "hidden");
    assert.equal(label.style.textOverflow, "ellipsis");
    assert.equal(label.style.maxWidth, "100%");
    assert.notEqual(segment.style.whiteSpace, "nowrap");
    return [segment.style.paddingInline, spacer?.style.width];
  } finally {
    view.unmount();
  }
}

await describe("SegmentedControl", async () => {
  await it("keeps long labels inside their segments", () => {
    assert.deepEqual(roomBesideLabel(false), ["4px", "8px"]);
    assert.deepEqual(roomBesideLabel(true), ["4px", undefined]);
  });

  await it("switches selection on click and horizontal arrow keys", () => {
    const observed: string[] = [];

    const tree = DomTestController.renderWeb(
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
    const html = DomTestController.renderSsr(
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

  await it("marks the selected segment before it is measured", () => {
    for (const direction of ["ltr", "rtl"] as const) {
      const html = DomTestController.renderSsr(unanimatedControl(direction));
      const [week, pill, month] = ["option-week", "indicator", "option-month"].map((id) =>
        html.indexOf(`data-testid="view-${id}"`),
      );
      assert.ok(week !== undefined && pill !== undefined && month !== undefined);
      assert.ok(week < pill && pill < month, direction);
    }
  });

  await it("moves the pill to the measured place of the segment, from the left in both directions", async () => {
    const expected = {
      isPartOfSegment: false,
      left: "0px",
      transform: "translate3d(70px, 4px, 0)",
      width: "60px",
      transition: "none",
    };
    assert.deepEqual(await measurePill("ltr"), expected);
    assert.deepEqual(await measurePill("rtl"), expected);
  });

  await it("supports vertical arrows, keeps a tab stop without a selection, and does not swallow the press after a scrub", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const observed: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SegmentedControl, {
          ariaLabel: "Calendar range",
          options: [
            { value: "day", label: "Day", disabled: true },
            { value: "week", label: "Week" },
            { value: "month", label: "Month" },
          ],
          testId: "scrub-segment",
          onChange: (next: string) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const day = tree.getByTestId("scrub-segment-option-day");
      const week = tree.getByTestId("scrub-segment-option-week");
      const month = tree.getByTestId("scrub-segment-option-month");
      assert.equal(day.getAttribute("tabindex"), "-1");
      assert.equal(week.getAttribute("tabindex"), "0");

      DomTestController.dispatchKey(week, "ArrowDown");
      assert.equal(month.getAttribute("aria-checked"), "true");
      DomTestController.dispatchKey(month, "ArrowUp");
      assert.equal(week.getAttribute("aria-checked"), "true");

      // A scrub that ends without a click (touch) used to leave the next press swallowed.
      firePointer(week, "pointerdown", 0);
      firePointer(week, "pointermove", 40);
      firePointer(week, "pointerup", 40);
      firePointer(month, "pointerdown", 0);
      firePointer(month, "pointerup", 0);
      act(() => {
        month.click();
      });
      assert.equal(month.getAttribute("aria-checked"), "true");
      assert.deepEqual(observed.splice(0), ["month", "week", "month"]);

      // The click that ends a scrub chooses nothing. Later, a screen reader clicks without a pointer.
      firePointer(month, "pointerdown", 0);
      firePointer(month, "pointermove", 40);
      firePointer(month, "pointerup", 40);
      act(() => {
        week.click();
      });
      assert.deepEqual(observed, []);
      firePointer(month, "pointerdown", 0);
      firePointer(month, "pointermove", 40);
      firePointer(month, "pointerup", 40);
      act(() => {
        context.mock.timers.tick(1);
        week.click();
      });
      assert.deepEqual(observed, ["week"]);
    } finally {
      tree.unmount();
    }
  });

  await it("selects the segment under the pointer, also when segments differ in width", () => {
    const observed: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SegmentedControl, {
          options: VIEW_OPTIONS,
          defaultValue: "day",
          testId: "uneven",
          onChange: (next: string) => {
            observed.push(next);
          },
        }),
      ),
    );
    try {
      const [day, week, month] = VIEW_OPTIONS.map(({ value }) =>
        tree.getByTestId(`uneven-option-${value}`),
      );
      assert.ok(day !== undefined && week !== undefined && month !== undefined);
      day.getBoundingClientRect = (): DOMRect => rectOf(0, 0, 60, 32);
      week.getBoundingClientRect = (): DOMRect => rectOf(60, 0, 30, 32);
      month.getBoundingClientRect = (): DOMRect => rectOf(90, 0, 110, 32);
      firePointer(day, "pointerdown", 10);
      firePointer(day, "pointermove", 95);
      firePointer(day, "pointermove", 400);
      assert.deepEqual(observed, ["month"], "beside the control the last one stays selected");
      firePointer(day, "pointermove", 70);
      firePointer(day, "pointerup", 70);
      assert.deepEqual(observed, ["month", "week"]);
    } finally {
      tree.unmount();
    }
  });

  await it("manages segmented selection via SegmentedControlModel and SegmentedControlController", () => {
    const observed: string[] = [];
    const model = new SegmentedControlModel({
      options: [{ value: "day" }, { value: "week" }, { value: "month", disabled: true }],
      defaultValue: "day",
    });
    const controller = new SegmentedControlController(model);
    controller.syncOptions({
      options: [{ value: "day" }, { value: "week" }, { value: "month", disabled: true }],
      controlled: false,
      onChange: (val) => {
        observed.push(val);
      },
    });

    assert.equal(controller.getState().selectedIndex, 0);
    controller.selectOption("week");
    assert.equal(controller.getState().selectedValue, "week");
    assert.equal(controller.selectOption("month"), false);
    assert.deepEqual(observed, ["week"]);
  });

  await it("keeps room for the longest word of its labels in every segment", () => {
    const options = [
      ...VIEW_OPTIONS,
      { value: "all", label: "Unsubscribed only" },
      { value: "new", label: "New", icon: "plus" },
    ];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(SegmentedControl, { ariaLabel: "View", options, testId: "seg" }),
      ),
    );
    try {
      for (const { value, label, icon } of options.map((option) => ({ icon: "", ...option }))) {
        const segment = view.getByTestId(`seg-option-${value}`);
        const spare = [...segment.querySelectorAll<HTMLElement>("*")].find(
          (element) => element.style.visibility === "hidden",
        );
        // More room than for its own label would part the label from its icon.
        assert.equal(spare?.textContent, icon === "" ? `${label}\nUnsubscribed` : label);
        assert.ok(spare.closest("[aria-hidden=true]") !== null);
        assert.equal(spare.style.whiteSpace, icon === "" ? "pre-line" : "");
      }
    } finally {
      view.unmount();
    }
  });
});
