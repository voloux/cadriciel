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
