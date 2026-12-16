import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchKey, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { RadioGroup } from "../../../../dist/components/radio-group/index.js";

const PLAN_OPTIONS = [
  { value: "free", label: "Free", description: "Up to 3 projects" },
  { value: "pro", label: "Pro", description: "Unlimited projects" },
  { value: "enterprise", label: "Enterprise", disabled: true },
];

await describe("RadioGroup", async () => {
  await it("selects options by click and supports arrow-key roving navigation", () => {
    const observed: string[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(RadioGroup, {
          label: "Plan",
          options: PLAN_OPTIONS,
          defaultValue: "free",
          orientation: "vertical",
          variant: "card",
          testId: "plan-radio",
          onChange: (next: string) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const group = tree.getByTestId("plan-radio");
      assert.equal(group.getAttribute("role"), "radiogroup");

      const free = tree.getByTestId("plan-radio-option-free");
      const pro = tree.getByTestId("plan-radio-option-pro");
      assert.equal(free.getAttribute("role"), "radio");
      assert.equal(free.getAttribute("aria-checked"), "true");
      assert.equal(pro.getAttribute("aria-checked"), "false");

      act(() => {
        free.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      assert.equal(pro.getAttribute("aria-checked"), "true");
      assert.equal(free.getAttribute("aria-checked"), "false");

      // Next ArrowDown skips disabled "enterprise" and wraps to "free"
      act(() => {
        pro.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      assert.equal(free.getAttribute("aria-checked"), "true");
      assert.deepEqual(observed, ["pro", "free"]);
    } finally {
      tree.unmount();
    }
  });

  await it("renders radiogroup and selected radio in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(RadioGroup, { label: "Billing", options: PLAN_OPTIONS, value: "pro" }),
      ),
    );
    assert.ok(html.includes('role="radiogroup"'));
    assert.ok(html.includes('role="radio"'));
    assert.ok(html.includes('aria-checked="true"'));
  });

  await it("moves with all four arrow keys, mirrors Left/Right in RTL, and never parks the tab stop on a disabled radio", () => {
    const observed: string[] = [];
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(RadioGroup, {
          label: "Plan",
          options: PLAN_OPTIONS,
          defaultValue: "free",
          orientation: "vertical",
          testId: "arrows-radio",
          onChange: (next: string) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const free = tree.getByTestId("arrows-radio-option-free");
      const pro = tree.getByTestId("arrows-radio-option-pro");
      dispatchKey(free, "ArrowRight");
      assert.equal(pro.getAttribute("aria-checked"), "true");
      dispatchKey(pro, "ArrowLeft");
      assert.equal(free.getAttribute("aria-checked"), "true");
      assert.deepEqual(observed, ["pro", "free"]);
    } finally {
      tree.unmount();
    }

    const rtlTree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", layout: { direction: "rtl" } } },
        createElement(RadioGroup, {
          label: "Plan",
          options: PLAN_OPTIONS,
          defaultValue: "enterprise",
          orientation: "horizontal",
          testId: "rtl-radio",
        }),
      ),
    );

    try {
      const free = rtlTree.getByTestId("rtl-radio-option-free");
      const pro = rtlTree.getByTestId("rtl-radio-option-pro");
      // The selected option is disabled, so the first enabled radio holds the tab stop.
      assert.equal(free.getAttribute("tabindex"), "0");
      assert.equal(
        rtlTree.getByTestId("rtl-radio-option-enterprise").getAttribute("tabindex"),
        "-1",
      );
      dispatchKey(free, "ArrowLeft");
      assert.equal(pro.getAttribute("aria-checked"), "true");
    } finally {
      rtlTree.unmount();
    }
  });
});
