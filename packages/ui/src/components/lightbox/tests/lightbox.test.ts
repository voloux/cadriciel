import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Lightbox } from "../../../../dist/components/lightbox/index.js";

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

await describe("Lightbox", async () => {
  await it("navigates with arrows and thumbnails, zooms via keys/buttons/double-click, and closes on Escape", () => {
    const closedStates: boolean[] = [];

    const tree = renderWeb(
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

      // Next via ArrowRight
      act(() => {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.ok(getPortalElement("gallery-counter").textContent.includes("2 / 3"));
      assert.ok(getPortalElement("gallery-caption").textContent.includes("Pacific horizon"));

      // Previous via ArrowLeft
      act(() => {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      });
      assert.ok(getPortalElement("gallery-counter").textContent.includes("1 / 3"));

      // Jump via thumbnail filmstrip
      act(() => {
        getPortalElement("gallery-thumbnail-2").click();
      });
      assert.ok(getPortalElement("gallery-counter").textContent.includes("3 / 3"));
      assert.ok(getPortalElement("gallery-caption").textContent.includes("Golden hour sand"));

      // Zoom in via '+' and out via '-'
      act(() => {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "+", bubbles: true }));
      });
      assert.ok(getPortalElement("gallery-zoom-level").textContent.includes("150%"));

      act(() => {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "-", bubbles: true }));
      });
      assert.ok(getPortalElement("gallery-zoom-level").textContent.includes("100%"));

      // Double-click stage zooms in to 200%
      const stage = getPortalElement("gallery-stage");
      act(() => {
        stage.click();
        stage.click();
      });
      assert.ok(getPortalElement("gallery-zoom-level").textContent.includes("200%"));

      // Close via Escape
      act(() => {
        dialog.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      assert.deepEqual(closedStates, [false]);
    } finally {
      tree.unmount();
    }
  });

  await it("renders nothing when closed and renders active caption in SSR when open", () => {
    const closedHtml = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Lightbox, { open: false, onOpenChange: () => {}, items: GALLERY_ITEMS }),
      ),
    );
    assert.equal(closedHtml.includes('role="dialog"'), false);

    const openHtml = renderSsr(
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

  await it("starts every open from initialIndex at 100% zoom", () => {
    const tree = renderWeb(renderLightbox(true));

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
});
