import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Coachmark,
  CoachmarkController,
  CoachmarkModel,
} from "../../../../dist/components/coachmark/index.js";

await describe("Coachmark", async () => {
  await it("navigates steps with Next/Back, finishes on last step, and dismisses on Escape or Skip", () => {
    const visited: number[] = [];
    let finished = 0;
    let skipped = 0;
    const steps = [
      {
        id: "s1",
        title: "Command bar",
        description: "Search anything fast.",
        targetLabel: "Top bar",
      },
      { id: "s2", title: "Shortcuts", description: "Press K to open.", targetLabel: "Keyboard" },
    ];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Coachmark, {
          testId: "tour",
          open: true,
          steps,
          onStepChange: (step) => {
            visited.push(step);
          },
          onFinish: () => {
            finished += 1;
          },
          onSkip: () => {
            skipped += 1;
          },
        }),
      ),
    );

    try {
      const dialog = view.getByTestId("tour");
      assert.equal(dialog.getAttribute("role"), "dialog");
      assert.ok(dialog.textContent.includes("Command bar"));
      assert.equal(view.getByTestId("tour-target").textContent, "Top bar");

      act(() => {
        view.getByTestId("tour-next").click();
      });
      assert.deepEqual(visited, [1]);
      assert.ok(dialog.textContent.includes("Shortcuts"));

      act(() => {
        view.getByTestId("tour-back").click();
      });
      assert.deepEqual(visited, [1, 0]);

      act(() => {
        view.getByTestId("tour-next").click();
      });
      act(() => {
        view.getByTestId("tour-next").click();
      });
      assert.equal(finished, 1);

      DomTestController.dispatchKey(dialog, "Escape");
      assert.equal(skipped, 1);

      act(() => {
        view.getByTestId("tour-skip").click();
      });
      assert.equal(skipped, 2);
    } finally {
      view.unmount();
    }
  });

  await it("renders nothing when closed and renders dialog cleanly in SSR when open", () => {
    const closedHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Coachmark, {
          open: false,
          steps: [{ title: "Step 1", description: "Hidden" }],
        }),
      ),
    );
    assert.equal(closedHtml.includes("Step 1"), false);

    const openHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Coachmark, {
          open: true,
          steps: [{ title: "Welcome", description: "Start here" }],
        }),
      ),
    );
    assert.ok(openHtml.includes('role="dialog"'));
    assert.ok(openHtml.includes("Welcome"));
  });

  await it("renders spotlight cutout and highlight ring via PortalPrimitive when targetSelector matches with tone='accent'", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          "div",
          null,
          createElement("button", { id: "spotlight-target", type: "button" }, "Launch"),
          createElement(Coachmark, {
            testId: "spot-tour",
            open: true,
            tone: "accent",
            steps: [
              {
                id: "spot-1",
                title: "Launch button",
                description: "Click here to start your workflow.",
                targetSelector: "#spotlight-target",
                placement: "bottom",
                spotlightPadding: 10,
              },
            ],
          }),
        ),
      ),
    );

    try {
      const spotlight = document.querySelector('[data-testid="spot-tour-spotlight"]');
      assert.ok(spotlight instanceof HTMLElement);
      const ring = document.querySelector('[data-testid="spot-tour-ring"]');
      assert.ok(ring instanceof HTMLElement);
      assert.equal(ring.style.borderWidth, "2px");

      const dialog = document.querySelector('[data-testid="spot-tour"]');
      assert.ok(dialog instanceof HTMLElement);
      assert.equal(dialog.getAttribute("role"), "dialog");
      assert.equal(dialog.getAttribute("aria-modal"), "true");
      assert.ok(dialog.textContent.includes("Launch button"));

      // The modal spotlight variant takes focus and is described by the step description.
      const nextButton = document.querySelector('[data-testid="spot-tour-next"]');
      assert.ok(nextButton instanceof HTMLElement);
      assert.equal(document.activeElement, nextButton);
      const describedBy = dialog.getAttribute("aria-describedby");
      assert.ok(describedBy !== null && describedBy.length > 0);
      assert.ok(
        document.getElementById(describedBy)?.textContent.includes("Click here to start") === true,
      );
    } finally {
      view.unmount();
    }
  });

  await it("clamps step indices and computes spotlight geometry via CoachmarkModel and CoachmarkController", () => {
    const model = new CoachmarkModel(0);
    const controller = new CoachmarkController(model);

    assert.equal(controller.commitStep(5, 2, false), 1);
    assert.equal(controller.getState().uncontrolledStep, 1);
    assert.equal(controller.commitStep(-3, 2, false), 0);
    assert.equal(controller.getState().uncontrolledStep, 0);

    const rect = CoachmarkController.computeSpotlightRect(
      { x: 20, y: 30, width: 100, height: 40 },
      10,
    );
    assert.deepEqual(rect, { x: 10, y: 20, width: 120, height: 60 });
  });
});
