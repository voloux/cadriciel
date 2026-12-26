import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { VolouxProvider } from "@voloux/ui/surface";
import { TokenCompilerController } from "@voloux/ui/tokens";

import {
  Checkbox,
  CheckboxController,
  CheckboxModel,
  CheckboxStyleResolver,
} from "../../../../dist/components/checkbox/index.js";

const resolveMetrics = (baseSize: number) =>
  CheckboxStyleResolver.resolveMetrics(
    TokenCompilerController.compile(
      ConfigController.resolve({ preset: "elevated", typography: { baseSize } }),
    ),
    "md",
  );

await describe("Checkbox", async () => {
  await it("toggles uncontrolled checked state and fires onCheckedChange", () => {
    const observed: boolean[] = [];

    const tree = DomTestController.renderWeb(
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

    const tree = DomTestController.renderWeb(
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
    const html = DomTestController.renderSsr(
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

  await it("manages checked, indeterminate, and interaction state via CheckboxModel and CheckboxController", () => {
    const observed: boolean[] = [];
    const model = new CheckboxModel(false, false, false);
    const controller = new CheckboxController(model);
    controller.syncOptions({
      controlled: false,
      onCheckedChange: (next) => {
        observed.push(next);
      },
    });

    assert.equal(controller.deriveSurfaceState(), "rest");
    controller.handleHoverIn();
    assert.equal(controller.deriveSurfaceState(), "hover");
    controller.handlePress();
    assert.equal(controller.getState().checked, true);
    assert.equal(controller.deriveSurfaceState(), "selected");
    assert.deepEqual(observed, [true]);
  });

  await it("stands on the first line of its label, with and without a description", () => {
    for (const description of [undefined, "You can change this later"]) {
      const view = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated" } },
          createElement(Checkbox, {
            label: "I agree to the terms of use and to the privacy policy",
            description,
            testId: "consent",
          }),
        ),
      );
      try {
        assert.equal(view.getByTestId("consent").style.alignItems, "flex-start");
      } finally {
        view.unmount();
      }
    }
  });

  await it("sizes its box and check mark with the text of the brand", () => {
    assert.deepEqual(resolveMetrics(16), { indicatorSize: 20, iconSize: 14 });
    assert.deepEqual(resolveMetrics(22), { indicatorSize: 28, iconSize: 20 });
    assert.deepEqual(resolveMetrics(12), { indicatorSize: 16, iconSize: 10 });
  });
});
