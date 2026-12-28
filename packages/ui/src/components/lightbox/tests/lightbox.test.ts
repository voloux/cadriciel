import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Lightbox,
  LightboxController,
  LightboxModel,
  clampLightboxZoom,
} from "../../../../dist/components/lightbox/index.js";

const GALLERY_ITEMS = [
  {
    id: "p1",
    src: "https://example.com/1.jpg",
    alt: "Alpine Peak",
    caption: "Dawn over the ridge",
  },
  { id: "p2", src: "https://example.com/2.jpg", alt: "Ocean Cliff", caption: "Pacific horizon" },
  { id: "p3", src: "https://example.com/3.jpg", alt: "Desert Dunes", caption: "Golden hour sand" },
];

function getPortalElement(id: string): HTMLElement {
  const el = document.querySelector(`[data-testid="${id}"]`);
  assert.ok(el instanceof HTMLElement, `Expected element with data-testid="${id}"`);
  return el;
}

const renderLightbox = (open: boolean) =>
  createElement(
    VolouxProvider,
    { config: { preset: "elevated", motion: { reducedMotion: "instant" } } },
    createElement(Lightbox, {
      open,
      onOpenChange: () => {},
      items: GALLERY_ITEMS,
      initialIndex: 1,
      testId: "reopen",
    }),
  );

/** A press that ends where the pointer has moved to, and the click that follows if there is one. */
function press(testId: string, from: readonly [number, number], to = from, clickId = testId): void {
  const el = getPortalElement(testId);
  const init = { bubbles: true, cancelable: true, pointerId: 1, pointerType: "touch" };
  const steps = [
    ["pointerdown", from],
    ["pointermove", [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2]],
    ["pointermove", to],
    ["pointerup", to],
  ] as const;
  for (const [type, [clientX, clientY]] of steps) {
    act(() => {
      el.dispatchEvent(new PointerEvent(type, { ...init, clientX, clientY }));
    });
  }
  if (from === to) {
    act(() => {
      getPortalElement(clickId).click();
    });
  }
}

const readCounter = (): string => getPortalElement("reopen-counter").textContent;

const readPlace = (testId: string): string =>
  getPortalElement(`${testId}-stage`).querySelector<HTMLElement>('[style*="translate3d"]')?.style
    .transform ?? "";

/** The width that a picture of 240 × 150 gets when it is loaded and `shownWidth` px wide. */
function readWidthOnceLoaded(shownWidth: number): string | undefined {
  const page = DomTestController.renderWeb(renderLightbox(true));
  try {
    const image = getPortalElement("reopen-image");
    const box = image.parentElement;
    assert.ok(box !== null);
    Object.defineProperty(box, "offsetWidth", { value: shownWidth });
    // The test DOM does not know min() and would drop the value.
    const style: Record<string, string> = {};
    Object.defineProperties(image, {
      naturalHeight: { value: 150 },
      naturalWidth: { value: 240 },
      style: { value: style },
    });
    act(() => {
      image.dispatchEvent(new Event("load"));
    });
    return style.width;
  } finally {
    page.unmount();
  }
}

function createMeasuredController(minZoom = 1): LightboxController {
  const controller = new LightboxController(true);
  controller.syncOptions({
    open: true,
    itemCount: 3,
    initialIndex: 0,
    minZoom,
    maxZoom: 4,
    zoomStep: 0.5,
    closeOnBackdrop: true,
    isRtl: false,
    doubleTapWindowMs: 300,
  });
  controller.handleViewportMeasure({ x: 0, y: 60, width: 1000, height: 600 });
  controller.handlePictureMeasure({ x: 100, y: 110, width: 800, height: 500 });
  return controller;
}

const thumbnailTabStops = (): readonly number[] =>
  [0, 1, 2].map((index) => getPortalElement(`reopen-thumbnail-${String(index)}`).tabIndex);

await describe("Lightbox", async () => {
  await it("navigates with arrows and thumbnails, zooms via keys/buttons/double-click, and closes on Escape", () => {
    const closedStates: boolean[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Lightbox, {
          open: true,
          onOpenChange: (nextOpen: boolean) => {
            closedStates.push(nextOpen);
          },
          items: GALLERY_ITEMS,
          initialIndex: 0,
          testId: "gallery",
        }),
      ),
    );

    try {
      const dialog = getPortalElement("gallery-dialog");
      assert.equal(dialog.getAttribute("role"), "dialog");
      assert.equal(dialog.getAttribute("aria-modal"), "true");
      assert.ok(getPortalElement("gallery-counter").textContent.includes("1 / 3"));
      assert.ok(getPortalElement("gallery-caption").textContent.includes("Dawn over the ridge"));
      assert.ok(getPortalElement("gallery-zoom-level").textContent.includes("100%"));

      act(() => {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.ok(getPortalElement("gallery-counter").textContent.includes("2 / 3"));
      assert.ok(getPortalElement("gallery-caption").textContent.includes("Pacific horizon"));

      act(() => {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      });
      assert.ok(getPortalElement("gallery-counter").textContent.includes("1 / 3"));

      act(() => {
        getPortalElement("gallery-thumbnail-2").click();
      });
      assert.ok(getPortalElement("gallery-counter").textContent.includes("3 / 3"));
      assert.ok(getPortalElement("gallery-caption").textContent.includes("Golden hour sand"));

      act(() => {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "+", bubbles: true }));
      });
      assert.ok(getPortalElement("gallery-zoom-level").textContent.includes("150%"));

      act(() => {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "-", bubbles: true }));
      });
      assert.ok(getPortalElement("gallery-zoom-level").textContent.includes("100%"));

      const stage = getPortalElement("gallery-stage");
      act(() => {
        stage.click();
        stage.click();
      });
      assert.ok(getPortalElement("gallery-zoom-level").textContent.includes("200%"));

      act(() => {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      assert.deepEqual(closedStates, [false]);
    } finally {
      tree.unmount();
    }
  });

  await it("renders nothing when closed and renders active caption in SSR when open", () => {
    const closedHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Lightbox, { open: false, onOpenChange: () => {}, items: GALLERY_ITEMS }),
      ),
    );
    assert.equal(closedHtml.includes('role="dialog"'), false);

    const openHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Lightbox, {
          open: true,
          onOpenChange: () => {},
          items: GALLERY_ITEMS,
          initialIndex: 1,
        }),
      ),
    );
    assert.ok(openHtml.includes('role="dialog"'));
    assert.ok(openHtml.includes("Pacific horizon"));
  });

  await it("keeps the thumbnails one Tab stop that follows the current image", () => {
    const tree = DomTestController.renderWeb(renderLightbox(true));

    try {
      assert.deepEqual(thumbnailTabStops(), [-1, 0, -1]);
      const current = getPortalElement("reopen-thumbnail-1");
      act(() => {
        current.focus();
      });
      DomTestController.dispatchKey(current, "ArrowRight");
      assert.deepEqual(thumbnailTabStops(), [-1, -1, 0]);
      assert.equal(document.activeElement, getPortalElement("reopen-thumbnail-2"));
    } finally {
      tree.unmount();
    }
  });

  await it("starts every open from initialIndex at 100% zoom", () => {
    const tree = DomTestController.renderWeb(renderLightbox(true));

    try {
      const dialog = getPortalElement("reopen-dialog");
      assert.ok(getPortalElement("reopen-counter").textContent.includes("2 / 3"));
      act(() => {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      act(() => {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "+", bubbles: true }));
      });
      assert.ok(getPortalElement("reopen-counter").textContent.includes("3 / 3"));
      assert.ok(getPortalElement("reopen-zoom-level").textContent.includes("150%"));

      tree.rerender(renderLightbox(false));
      assert.equal(document.querySelector('[data-testid="reopen-dialog"]'), null);

      tree.rerender(renderLightbox(true));
      assert.ok(getPortalElement("reopen-counter").textContent.includes("2 / 3"));
      assert.ok(getPortalElement("reopen-zoom-level").textContent.includes("100%"));
      assert.equal(
        getPortalElement("reopen-counter").parentElement?.getAttribute("aria-live"),
        "polite",
      );
    } finally {
      tree.unmount();
    }
  });

  await it("is swiped, dragged, and closed beside the picture as well", () => {
    const tree = DomTestController.renderWeb(renderLightbox(true));
    try {
      press("reopen-viewport", [300, 20], [100, 24]);
      assert.ok(readCounter().includes("3 / 3"), readCounter());
      press("reopen-viewport", [100, 20], [300, 24]);
      assert.ok(readCounter().includes("2 / 3"), readCounter());
    } finally {
      tree.unmount();
    }

    const reasons: string[] = [];
    const closing = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Lightbox, {
          open: true,
          onOpenChange: (_open, details) => {
            reasons.push(details?.reason ?? "");
          },
          items: GALLERY_ITEMS,
          testId: "closing",
        }),
      ),
    );
    try {
      press("closing-stage", [300, 300]);
      // The area around the picture has captured the pointer, and browsers may click it instead.
      press("closing-stage", [300, 300], undefined, "closing-viewport");
      assert.equal(reasons.length, 0, "the picture was pressed");
      press("closing-viewport", [20, 20]);
      assert.deepEqual(reasons, ["backdrop-press"]);
    } finally {
      closing.unmount();
    }
  });

  await it("moves a zoomed picture with the arrow keys", () => {
    const tree = DomTestController.renderWeb(renderLightbox(true));
    try {
      const dialog = getPortalElement("reopen-dialog");
      const pressKey = (key: string, shiftKey = false): string => {
        act(() => {
          dialog.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true }));
        });
        return readPlace("reopen");
      };
      assert.ok(pressKey("ArrowDown").includes("translate3d(0px, 0px"), "it is whole");
      pressKey("+");
      assert.ok(pressKey("ArrowDown").includes("translate3d(0px, -80px"));
      assert.ok(pressKey("ArrowUp").includes("translate3d(0px, 0px"));
      assert.ok(pressKey("ArrowRight", true).includes("translate3d(-80px, 0px"));
      assert.ok(readCounter().includes("2 / 3"));
      assert.ok(pressKey("ArrowRight").includes("scale(1)"), "the next picture is whole again");
      assert.ok(readCounter().includes("3 / 3"));
    } finally {
      tree.unmount();
    }
  });

  await it("keeps a zoomed picture within reach, and zooms into the place of a double tap", () => {
    const controller = createMeasuredController();
    const readView = (): readonly number[] => {
      const { zoom, panX, panY } = controller.getState();
      return [zoom, panX, panY];
    };
    controller.setZoomLevel(2);
    controller.setPanOffset(9000, -9000);
    // 800 × 500 px at 200% in an area of 1000 × 600 px: 300 px and 200 px stand out on each side.
    assert.deepEqual(readView(), [2, 300, -200]);
    controller.zoomOut();
    assert.deepEqual(readView(), [1.5, 100, -75], "less of it stands out");
    controller.handlePictureMeasure({ x: 300, y: 160, width: 400, height: 400 });
    assert.deepEqual(readView(), [1.5, 0, 0], "the next picture is smaller");
    controller.toggleZoom();
    assert.deepEqual(readView(), [1, 0, 0]);

    controller.handlePictureMeasure({ x: 100, y: 110, width: 800, height: 500 });
    controller.handlePinchDoubleTap(1000, { clientX: 700, clientY: 460 });
    assert.deepEqual(readView(), [2, -200, -100]);
    controller.handleStageClick(1010, { clientX: 700, clientY: 460 });
    assert.deepEqual(readView(), [2, -200, -100], "the click that ends the same tap");
  });

  await it("shows also a picture that has proportions but no size", () => {
    assert.equal(readWidthOnceLoaded(0), "min(calc(84vw - 27px), 70vh * 1.6)");
    assert.equal(readWidthOnceLoaded(80), undefined, "a picture with a size keeps it");
  });

  await it("returns to 100% where the picture can be smaller, too", () => {
    const controller = createMeasuredController(0.5);
    controller.toggleZoom();
    assert.equal(controller.getState().zoom, 2);
    controller.toggleZoom();
    assert.equal(controller.getState().zoom, 1);
    controller.zoomOut();
    const event = { key: "0", preventDefault: (): void => {}, stopPropagation: (): void => {} };
    controller.handleKeyDown(event);
    assert.equal(controller.getState().zoom, 1);
  });

  await it("tracks slide navigation, zoom clamping, and reset via LightboxModel and LightboxController", () => {
    const indices: number[] = [];
    const model = new LightboxModel(true, 0);
    const controller = new LightboxController(model);
    controller.syncOptions({
      open: true,
      itemCount: 3,
      initialIndex: 0,
      minZoom: 1,
      maxZoom: 3,
      zoomStep: 0.5,
      closeOnBackdrop: true,
      isRtl: false,
      doubleTapWindowMs: 300,
      onOpenChange: () => {},
      onIndexChange: (idx) => {
        indices.push(idx);
      },
    });

    assert.equal(clampLightboxZoom(4, 1, 3), 3);
    controller.goNext();
    assert.equal(controller.getState().activeIndex, 1);
    assert.equal(controller.getState().slideDirection, "next");
    assert.deepEqual(indices, [1]);

    controller.zoomIn();
    assert.equal(controller.getState().zoom, 1.5);
    controller.toggleZoom();
    assert.equal(controller.getState().zoom, 1);
  });
});
