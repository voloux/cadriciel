import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Masonry,
  MasonryController,
  MasonryModel,
  MasonryStyleResolver,
  distributeMasonryColumns,
} from "../../../../dist/components/masonry/index.js";

await describe("Masonry", async () => {
  await it("distributes children evenly across columns", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          Masonry,
          { columns: 3, gap: "3", testId: "masonry-grid" },
          createElement("div", { key: "a" }, "A"),
          createElement("div", { key: "b" }, "B"),
          createElement("div", { key: "c" }, "C"),
          createElement("div", { key: "d" }, "D"),
        ),
      ),
    );

    try {
      const col1 = view.getByTestId("masonry-grid-masonry-col-1");
      const col2 = view.getByTestId("masonry-grid-masonry-col-2");
      const col3 = view.getByTestId("masonry-grid-masonry-col-3");
      assert.equal(col1.children.length, 2);
      assert.equal(col2.children.length, 1);
      assert.equal(col3.children.length, 1);
    } finally {
      view.unmount();
    }
  });

  await it("balances columns using estimatedHeight when items are provided", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(Masonry, {
          columns: 2,
          testId: "balanced-masonry",
          items: [
            { key: "tall", content: createElement("div", null, "Tall"), estimatedHeight: 300 },
            { key: "s1", content: createElement("div", null, "Short 1"), estimatedHeight: 100 },
            { key: "s2", content: createElement("div", null, "Short 2"), estimatedHeight: 100 },
            { key: "s3", content: createElement("div", null, "Short 3"), estimatedHeight: 100 },
          ],
        }),
      ),
    );

    try {
      const col1 = view.getByTestId("balanced-masonry-masonry-col-1");
      const col2 = view.getByTestId("balanced-masonry-masonry-col-2");
      assert.equal(col1.children.length, 1);
      assert.equal(col2.children.length, 3);
    } finally {
      view.unmount();
    }
  });

  await it("updates MasonryModel and MasonryController state and distributes columns", () => {
    const model = new MasonryModel();
    const controller = new MasonryController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().columnCount, 2);

    controller.syncOptions({
      columns: 4,
      systemReducedMotion: true,
      configReducedMotion: "system",
      durationScale: 1,
    });

    assert.equal(controller.getState().columnCount, 4);
    assert.equal(controller.getState().reducedMotion, true);
    assert.equal(MasonryController.extractItemKey({ key: "card-1" }, 0), "card-1");
    assert.equal(MasonryController.extractItemKey("plain", 3), "m-3");
    assert.equal(distributeMasonryColumns([{ key: "a", content: "A" }], 2).length, 2);
    assert.equal(typeof MasonryStyleResolver.resolve, "function");
  });
});
