import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Container,
  ContainerController,
  ContainerModel,
  ContainerStyleResolver,
} from "../../../../dist/components/container/index.js";

await describe("Container", async () => {
  await it("applies configured breakpoint maxWidth, centering, and token horizontal gutters", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Container,
          { maxWidth: "md", padding: "6", safeArea: false, testId: "page-container" },
          "Workspace",
        ),
      ),
    );

    try {
      const el = view.getByTestId("page-container");
      assert.equal(el.style.width, "100%");
      assert.equal(el.style.maxWidth, "768px");
      assert.equal(el.style.marginInline, "auto");
      assert.ok(el.style.paddingInline.length > 0);
      assert.equal(el.textContent, "Workspace");
    } finally {
      view.unmount();
    }
  });

  await it("supports full width, uncentered alignment, and safeArea wrapper", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Container,
          { maxWidth: "full", centered: false, safeArea: true, testId: "full-container" },
          "Full",
        ),
      ),
    );

    try {
      const safe = view.getByTestId("full-container-safe-area");
      const el = view.getByTestId("full-container");
      assert.equal(safe.tagName.length > 0, true);
      assert.equal(el.style.maxWidth, "100%");
      assert.equal(el.style.marginInline, "");
    } finally {
      view.unmount();
    }
  });

  await it("updates ContainerModel and ContainerController state for safeArea and reduced motion", () => {
    const model = new ContainerModel();
    const controller = new ContainerController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().useSafeArea, false);
    assert.equal(controller.getState().reducedMotion, false);

    controller.syncOptions({
      safeArea: undefined,
      configSafeArea: "auto",
      systemReducedMotion: true,
      configReducedMotion: "system",
      durationScale: 1,
    });

    assert.equal(controller.getState().useSafeArea, true);
    assert.equal(controller.getState().reducedMotion, true);
    assert.deepEqual(ContainerController.HORIZONTAL_SAFE_EDGES, ["left", "right"]);
    assert.equal(typeof ContainerStyleResolver.resolve, "function");
  });

  await it("respects config.layout.containerQueries and containerQuery/containerName props", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", layout: { containerQueries: true } } },
        createElement(Container, { testId: "cq-on", containerName: "page" }, "On"),
        createElement(Container, { testId: "cq-off", containerQuery: false }, "Off"),
      ),
    );

    try {
      const onEl = tree.getByTestId("cq-on");
      assert.equal(onEl.style.containerType, "inline-size");
      assert.equal(onEl.style.containerName, "page");

      const offEl = tree.getByTestId("cq-off");
      assert.equal(offEl.style.containerType, "");
    } finally {
      tree.unmount();
    }
  });
});
