import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Checkbox } from "../../../../dist/components/checkbox/index.js";

await describe("Checkbox", async () => {
  await it("toggles uncontrolled checked state and fires onCheckedChange", () => {
    const observed: boolean[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Checkbox, {
          defaultChecked: false,
          label: "Accept terms",
          description: "Required to continue",
          testId: "terms-checkbox",
          onCheckedChange: (next: boolean) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const box = tree.getByTestId("terms-checkbox");
      assert.equal(box.getAttribute("role"), "checkbox");
      assert.equal(box.getAttribute("aria-checked"), "false");

      act(() => {
        box.click();
      });
      assert.equal(box.getAttribute("aria-checked"), "true");

      act(() => {
        box.click();
      });
      assert.equal(box.getAttribute("aria-checked"), "false");
      assert.deepEqual(observed, [true, false]);
    } finally {
      tree.unmount();
    }
  });

  await it("renders indeterminate mixed state and transitions to true on press", () => {
    const observed: boolean[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Checkbox, {
          indeterminate: true,
          label: "Partial",
          testId: "partial-checkbox",
          onCheckedChange: (next: boolean) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const box = tree.getByTestId("partial-checkbox");
      assert.equal(box.getAttribute("aria-checked"), "mixed");

      act(() => {
        box.click();
      });
      assert.deepEqual(observed, [true]);
    } finally {
      tree.unmount();
    }
  });

  await it("renders checked state in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(Checkbox, { checked: true, label: "Subscribe" }),
      ),
    );
    assert.ok(html.includes('role="checkbox"'));
    assert.ok(html.includes('aria-checked="true"'));
    assert.ok(html.includes("Subscribe"));
  });
});
