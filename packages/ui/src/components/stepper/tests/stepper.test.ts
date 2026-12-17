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

const STEPS = [
  { id: "account", label: "Account", description: "Create credentials" },
  { id: "billing", label: "Billing", status: "error" as const },
  { id: "confirm", label: "Confirm" },
];

await describe("Stepper", async () => {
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
