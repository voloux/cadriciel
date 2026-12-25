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

import type { ReactElement } from "react";

import type { BoundingRect } from "@voloux/ui/core";

import type { CoachmarkProps } from "../../../../dist/components/coachmark/index.js";

const TOUR_STEPS: CoachmarkProps["steps"] = [
  { title: "Create", description: "Make a report here.", targetSelector: "#first" },
  { title: "Share", description: "Send it to others.", targetSelector: "#second" },
];

/** A page with two buttons and a tour that explains them. */
function tourPage(props: Partial<CoachmarkProps>): ReactElement {
  return createElement(
    VolouxProvider,
    { config: { preset: "elevated" } },
    createElement("button", { id: "first", type: "button" }, "Report"),
    createElement("button", { id: "second", type: "button" }, "Share"),
    createElement(Coachmark, { testId: "tour", steps: TOUR_STEPS, ...props }),
  );
}

function launchPage(open: boolean): ReactElement {
  return createElement(
    VolouxProvider,
    { config: { preset: "elevated" } },
    createElement("button", { id: "spotlight-target", type: "button" }, "Launch"),
    createElement(Coachmark, {
      testId: "spot-tour",
      open,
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
  );
}

function find(selector: string): HTMLElement {
  const element = document.querySelector(selector);
  assert.ok(element instanceof HTMLElement, `${selector} is on the page`);
  return element;
}

function part(name: string): HTMLElement {
  return find(`[data-testid="tour${name}"]`);
}

function hasPart(name: string): boolean {
  return document.querySelector(`[data-testid="tour${name}"]`) !== null;
}

function placeAt(node: HTMLElement, rect: BoundingRect): void {
  Object.defineProperty(node, "getBoundingClientRect", { configurable: true, value: () => rect });
}

async function wait(ms: number): Promise<void> {
  await act(async () => {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, ms);
    });
  });
}

function press(name: string): void {
  act(() => {
    part(name).click();
  });
}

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
    const view = DomTestController.renderWeb(launchPage(false));
    placeAt(find("#spotlight-target"), { x: 100, y: 80, width: 90, height: 40 });
    view.rerender(launchPage(true));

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

    // Only what lies inside of the window can be lit.
    const viewport = { width: 1024, height: 768 };
    assert.deepEqual(
      CoachmarkController.computeSpotlightRect(
        { x: -20, y: 700, width: 1100, height: 100 },
        10,
        viewport,
      ),
      { x: 0, y: 690, width: 1024, height: 78 },
    );
    assert.deepEqual(
      CoachmarkController.computeSpotlightRect(
        { x: 40, y: -300, width: 100, height: 50 },
        10,
        viewport,
      ),
      { x: 30, y: 0, width: 120, height: 0 },
    );
    assert.deepEqual(CoachmarkController.computeSpotlightRect(null, 10, viewport), {
      x: 512,
      y: 384,
      width: 0,
      height: 0,
    });
  });

  await it("glides to the next target, and stays on it while the page moves", async () => {
    const view = DomTestController.renderWeb(tourPage({ open: false }));
    try {
      placeAt(find("#first"), { x: 100, y: 80, width: 90, height: 40 });
      placeAt(find("#second"), { x: 400, y: 300, width: 60, height: 40 });
      view.rerender(tourPage({ open: true }));

      const { style } = part("-ring");
      assert.deepEqual(
        [style.left, style.top, style.width, style.height],
        ["92px", "72px", "106px", "56px"],
      );
      assert.equal(style.transition, "", "the spotlight opens in its place");
      assert.equal(hasPart("-arrow"), true);

      press("-next");
      assert.deepEqual([style.left, style.top], ["392px", "292px"]);
      assert.ok(style.transition.startsWith("top "), style.transition);

      placeAt(find("#second"), { x: 400, y: 220, width: 60, height: 40 });
      await wait(60);
      assert.equal(style.top, "212px");
      assert.equal(style.transition, "", "it does not lag behind the page");
    } finally {
      view.unmount();
    }
  });

  await it("shows steps without a visible target in the middle of the window", async () => {
    const view = DomTestController.renderWeb(tourPage({ open: true }));
    try {
      // Elements that are not laid out have no size.
      const { style } = part("-ring");
      assert.deepEqual([style.left, style.top, style.borderWidth], ["512px", "384px", "0px"]);
      assert.equal(hasPart("-arrow"), false);
      assert.equal(part("").getAttribute("aria-modal"), "true");
      assert.ok(document.activeElement === part("-next"));

      placeAt(find("#first"), { x: 100, y: 80, width: 90, height: 40 });
      await wait(60);
      assert.deepEqual([style.left, style.borderWidth], ["92px", "2px"], "it has appeared");
      assert.equal(hasPart("-arrow"), true);
    } finally {
      view.unmount();
    }

    const html = DomTestController.renderSsr(tourPage({ open: true }));
    assert.equal(html.includes('role="dialog"'), false, "a server knows no places");
  });

  await it("begins again at its first step", async () => {
    const view = DomTestController.renderWeb(tourPage({ open: true }));
    try {
      press("-next");
      assert.equal(part("-counter").textContent, "2 / 2");
      view.rerender(tourPage({ open: false }));
      await wait(260);
      assert.equal(hasPart(""), false);
      view.rerender(tourPage({ open: true }));
      assert.equal(part("-counter").textContent, "1 / 2");

      press("-dot-1");
      assert.equal(part("-counter").textContent, "2 / 2");
      assert.equal(part("-dot-1").getAttribute("aria-current"), "step");
    } finally {
      view.unmount();
    }
  });

  await it("counts only several steps, and follows the brand's buttons", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", typographyScale: { uiTransform: "uppercase" } } },
        createElement(Coachmark, {
          testId: "tour",
          open: true,
          steps: [{ title: "Export", description: "Download the table." }],
        }),
      ),
    );
    try {
      assert.equal(hasPart("-counter"), false);
      assert.equal(hasPart("-dots"), false);
      assert.equal(hasPart("-back"), false);
      assert.ok(part("-next").innerHTML.includes("uppercase"));
    } finally {
      view.unmount();
    }
  });
});
