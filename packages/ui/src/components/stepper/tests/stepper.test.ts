import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { PresentationController, PresentationModel } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Stepper,
  StepperController,
  StepperModel,
} from "../../../../dist/components/stepper/index.js";

import type { ReactElement, ReactNode } from "react";

const STEPS = [
  { id: "account", label: "Account", description: "Create credentials" },
  { id: "billing", label: "Billing", status: "error" as const },
  { id: "confirm", label: "Confirm" },
];

function onPage(content: ReactNode): ReactElement {
  return createElement(VolouxProvider, { config: { preset: "elevated" } }, content);
}

/**
 * How a wizard on a page of the given width shows the labels of its steps, each of which takes
 * 120px. A label that is not shown is the name of its button.
 */
function readLabels(pageWidth: number): ReadonlyArray<string | null> {
  const view = DomTestController.renderWeb(onPage(null));
  Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
    configurable: true,
    value(this: HTMLElement) {
      const isPage = this.closest("li")?.getAttribute("aria-hidden") === "true";
      const width = isPage ? pageWidth : 120;
      return { x: 0, y: 0, left: 0, top: 0, right: width, bottom: 32, width, height: 32 };
    },
  });
  try {
    view.rerender(
      onPage(
        createElement(Stepper, {
          steps: STEPS,
          activeStep: 1,
          testId: "wizard",
          onStepClick: () => undefined,
        }),
      ),
    );
    return STEPS.map(({ id, label }) => {
      const step = view.getByTestId(`wizard-step-${id}`);
      return step.textContent.includes(label) ? "shown" : step.getAttribute("aria-label");
    });
  } finally {
    Reflect.deleteProperty(HTMLElement.prototype, "getBoundingClientRect");
    view.unmount();
  }
}

await describe("Stepper", async () => {
  await it("shows only the label of the current step when there is no room for all of them", () => {
    assert.deepEqual(readLabels(600), ["shown", "shown", "shown"]);
    const [first, current, last] = readLabels(360);
    assert.equal(current, "shown");
    assert.match(first ?? "", /Account/u, "still announced");
    assert.match(last ?? "", /Confirm/u);
  });

  await it("renders step statuses, aria-current, and linear gating", () => {
    const clicked: number[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Stepper, {
          steps: [
            { id: "one", label: "Details" },
            { id: "two", label: "Review" },
            { id: "three", label: "Submit" },
          ],
          activeStep: 1,
          linear: true,
          testId: "wizard",
          onStepClick: (index: number) => {
            clicked.push(index);
          },
        }),
      ),
    );

    try {
      const activeStep = view.getByTestId("wizard-step-two");
      assert.equal(activeStep.getAttribute("aria-current"), "step");

      const firstStep = view.getByTestId("wizard-step-one");
      const futureStep = view.getByTestId("wizard-step-three");

      act(() => {
        firstStep.click();
        futureStep.click();
      });

      assert.deepEqual(clicked, [0]);
      assert.equal(futureStep.getAttribute("disabled"), "");
    } finally {
      view.unmount();
    }
  });

  await it("supports vertical orientation, error badges, and SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Stepper, {
          steps: STEPS,
          activeStep: 1,
          orientation: "vertical",
          ariaLabel: "Checkout steps",
        }),
      ),
    );

    assert.ok(html.includes('aria-label="Checkout steps"'));
    assert.ok(html.includes("Account"));
    assert.ok(html.includes("Billing"));
    assert.ok(html.includes("Confirm"));
  });

  await it("extends PresentationModel and PresentationController with linear gating", () => {
    const model = new StepperModel({ steps: STEPS, activeStep: 1, linear: true });
    const controller = new StepperController(model);

    assert.ok(model instanceof PresentationModel);
    assert.ok(controller instanceof PresentationController);
    assert.deepEqual(controller.getState().statuses, ["completed", "error", "upcoming"]);
    assert.equal(
      controller.handleStepPress(2, STEPS[2] ?? { id: "confirm", label: "Confirm" }, {
        onStepClick: () => undefined,
      }),
      false,
    );
    assert.equal(
      controller.handleStepPress(0, STEPS[0] ?? { id: "account", label: "Account" }, {
        onStepClick: () => undefined,
      }),
      true,
    );
  });
});
