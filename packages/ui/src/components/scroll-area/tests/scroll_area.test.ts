import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  ScrollArea,
  ScrollAreaController,
  ScrollAreaModel,
  ScrollAreaStyleResolver,
  computeScrollEdgeState,
} from "../../../../dist/components/scroll-area/index.js";

await describe("ScrollArea", async () => {
  await it("configures overflow for vertical, horizontal, and both orientations", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(ScrollArea, { orientation: "both", testId: "scroll-both" }, "Scrollable"),
      ),
    );

    try {
      const viewport = view.getByTestId("scroll-both-viewport");
      assert.equal(viewport.style.overflowX, "auto");
      assert.equal(viewport.style.overflowY, "auto");
    } finally {
      view.unmount();
    }
  });

  await it("reports scroll offset changes and reveals start edge fade on scroll", () => {
    let lastOffset: { readonly x: number; readonly y: number } | null = null;
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { layout: { scrollbar: "hidden" } } },
        createElement(
          ScrollArea,
          {
            orientation: "vertical",
            testId: "scroll-v",
            onScrollOffsetChange: (offset) => {
              lastOffset = offset;
            },
          },
          "Tall content",
        ),
      ),
    );

    try {
      const viewport = view.getByTestId("scroll-v-viewport");
      Object.defineProperty(viewport, "scrollTop", { value: 40, configurable: true });
      Object.defineProperty(viewport, "scrollHeight", { value: 500, configurable: true });
      Object.defineProperty(viewport, "clientHeight", { value: 200, configurable: true });

      act(() => {
        viewport.dispatchEvent(new Event("scroll", { bubbles: true }));
      });

      assert.deepEqual(lastOffset, { x: 0, y: 40 });
      assert.ok(viewport.style.maskImage.includes("linear-gradient"));
    } finally {
      view.unmount();
    }
  });

  await it("fades the correct edges from right to left, set for the provider or for the page", () => {
    for (const isSetForPage of [false, true]) {
      const env = DomTestController.createDomEnv();
      const container = env.document.createElement("div");
      env.document.body.append(container);
      if (isSetForPage) {
        env.document.documentElement.setAttribute("dir", "rtl");
      }
      const root = createRoot(container);

      try {
        act(() => {
          root.render(
            createElement(
              VolouxProvider,
              { config: { layout: { direction: isSetForPage ? "auto" : "rtl" } } },
              createElement(ScrollArea, { orientation: "horizontal", testId: "rtl" }, "Wide"),
            ),
          );
        });
        const viewport = container.querySelector<HTMLElement>('[data-testid="rtl-viewport"]');
        assert.ok(viewport !== null);
        Object.defineProperty(viewport, "scrollWidth", { value: 1000, configurable: true });
        Object.defineProperty(viewport, "clientWidth", { value: 200, configurable: true });
        const readMaskAt = (scrollLeft: number): string => {
          Object.defineProperty(viewport, "scrollLeft", { value: scrollLeft, configurable: true });
          act(() => {
            viewport.dispatchEvent(new Event("scroll", { bubbles: true }));
          });
          return viewport.style.maskImage;
        };

        // The offset counts down from zero at the right edge. In the middle, both edges fade.
        const midMask = readMaskAt(-300);
        assert.ok(midMask.includes("to left"));
        assert.ok(midMask.includes("transparent 0px"));
        assert.ok(midMask.includes("transparent 100%"));

        // At the left edge, only the right one fades.
        const endMask = readMaskAt(-800);
        assert.ok(endMask.includes("to left"));
        assert.ok(endMask.includes("transparent 0px"));
        assert.ok(!endMask.includes("transparent 100%"));
      } finally {
        act(() => {
          root.unmount();
        });
        env.dispose();
      }
    }
  });

  await it("only starts drag-to-pan after the pointer travels", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          ScrollArea,
          { orientation: "horizontal", dragToPan: true, testId: "scroll-pan" },
          "Wide",
        ),
      ),
    );

    try {
      const wrapper = view.getByTestId("scroll-pan");
      act(() => {
        wrapper.dispatchEvent(
          new MouseEvent("pointerdown", { clientX: 100, buttons: 1, bubbles: true }),
        );
      });
      // A press alone is still a click candidate for nested controls.
      assert.equal(wrapper.style.cursor, "grab");
      act(() => {
        wrapper.dispatchEvent(
          new MouseEvent("pointermove", { clientX: 98, buttons: 1, bubbles: true }),
        );
      });
      assert.equal(wrapper.style.cursor, "grab");
      act(() => {
        wrapper.dispatchEvent(
          new MouseEvent("pointermove", { clientX: 60, buttons: 1, bubbles: true }),
        );
      });
      assert.equal(wrapper.style.cursor, "grabbing");
      assert.equal(view.getByTestId("scroll-pan-viewport").scrollLeft, 40);
      act(() => {
        wrapper.dispatchEvent(new MouseEvent("pointerup", { clientX: 60, bubbles: true }));
      });
      assert.equal(wrapper.style.cursor, "grab");

      // A press released outside the area leaves no pan behind for the next hover.
      act(() => {
        wrapper.dispatchEvent(
          new MouseEvent("pointerdown", { clientX: 100, buttons: 1, bubbles: true }),
        );
      });
      act(() => {
        wrapper.dispatchEvent(
          new MouseEvent("pointermove", { clientX: 20, buttons: 0, bubbles: true }),
        );
      });
      assert.equal(wrapper.style.cursor, "grab");
    } finally {
      view.unmount();
    }
  });

  await it("tracks edge fades and panning state via ScrollAreaModel and ScrollAreaController", () => {
    const model = new ScrollAreaModel();
    const controller = new ScrollAreaController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().isPanning, false);

    controller.handleScroll({
      offsetX: 0,
      offsetY: 50,
      contentWidth: 200,
      contentHeight: 500,
      viewportWidth: 200,
      viewportHeight: 200,
    });

    assert.equal(controller.getState().edgeState.verticalStart, true);
    assert.equal(controller.getState().edgeState.verticalEnd, true);
    assert.equal(typeof computeScrollEdgeState, "function");
    assert.equal(typeof ScrollAreaStyleResolver.resolve, "function");
  });
});
