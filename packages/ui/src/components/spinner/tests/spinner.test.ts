import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { VolouxProvider } from "@voloux/ui/surface";
import { TokenCompilerController } from "@voloux/ui/tokens";

import {
  Spinner,
  SpinnerController,
  SpinnerModel,
} from "../../../../dist/components/spinner/index.js";

await describe("Spinner", async () => {
  await it("renders ring and dots variants with status semantics", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          "div",
          null,
          createElement(Spinner, { testId: "ring-spinner", variant: "ring", ariaLabel: "Syncing" }),
          createElement(Spinner, { testId: "dots-spinner", variant: "dots", size: "lg" }),
        ),
      ),
    );

    try {
      const ring = view.getByTestId("ring-spinner");
      assert.equal(ring.getAttribute("role"), "status");
      assert.equal(ring.getAttribute("aria-label"), "Syncing");
      assert.equal(ring.querySelectorAll("svg").length, 1);

      const dots = view.getByTestId("dots-spinner");
      assert.equal(dots.getAttribute("role"), "status");
      assert.equal(dots.querySelectorAll("svg").length, 0);
    } finally {
      view.unmount();
    }
  });

  await it("renders cleanly in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(Spinner, { tone: "info" }),
      ),
    );
    assert.ok(html.includes('role="status"'));
    assert.ok(html.includes('aria-label="Loading"'));
  });

  await it("resolves dimensions and dot sizing via SpinnerModel and SpinnerController", () => {
    const model = new SpinnerModel({ variant: "ring", size: "lg" });
    const controller = new SpinnerController(model);

    assert.equal(controller.getState().dimension, 32);
    assert.equal(controller.getState().dotSize, 8);
    assert.equal(SpinnerController.DOT_DESCRIPTORS.length, 3);

    controller.syncOptions({ variant: "dots", size: 8 });
    assert.equal(controller.getState().dimension, 12);
    assert.equal(controller.getState().dotSize, 4);

    const tokens = TokenCompilerController.compile(
      ConfigController.resolve({ preset: "elevated", typography: { baseSize: 22 } }),
    );
    assert.equal(SpinnerModel.resolveDimension("md", tokens), 34);
    assert.equal(SpinnerModel.resolveDimension(24, tokens), 24);
  });
});
