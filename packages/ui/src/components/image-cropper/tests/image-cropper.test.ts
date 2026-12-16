import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { ImageCropper } from "../../../../dist/components/image-cropper/index.js";

import type { ImageCropValue } from "../../../../dist/components/image-cropper/index.js";

await describe("ImageCropper", async () => {
  await it("adjusts zoom, rotates 90 degrees, straightens, and shows rule-of-thirds overlay during manipulation", () => {
    const changes: ImageCropValue[] = [];

    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ImageCropper, {
          src: "https://example.com/portrait.jpg",
          alt: "Profile portrait",
          aspectRatio: 1,
          circularMask: true,
          onCropChange: (crop: ImageCropValue) => {
            changes.push(crop);
          },
          testId: "cropper",
        }),
      ),
    );

    try {
      assert.equal(view.getByTestId("cropper-zoom-value").textContent, "100%");

      act(() => {
        view.getByTestId("cropper-zoom-in").click();
      });
      assert.equal(view.getByTestId("cropper-zoom-value").textContent, "125%");
      // Rule-of-thirds overlay appears while manipulating
      assert.equal(view.getByTestId("cropper-grid").getAttribute("aria-hidden"), "true");

      act(() => {
        view.getByTestId("cropper-rotate").click();
      });
      const lastAfterRotate = changes.at(-1);
      assert.equal(lastAfterRotate?.rotation, 90);

      act(() => {
        view.getByTestId("cropper-straighten-right").click();
      });
      const lastAfterStraighten = changes.at(-1);
      assert.equal(lastAfterStraighten?.straightenAngle, 5);

      act(() => {
        view.getByTestId("cropper-reset").click();
      });
      assert.equal(view.getByTestId("cropper-zoom-value").textContent, "100%");
    } finally {
      view.unmount();
    }
  });

  await it("makes the crop frame keyboard-resizable, reports it, and keeps arrow keys on a handle from panning", () => {
    const changes: ImageCropValue[] = [];

    const view = renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            interaction: {
              focusRing: { width: 3, offset: 0, style: "solid", visibility: "always" },
            },
          },
        },
        createElement(ImageCropper, {
          src: "https://example.com/portrait.jpg",
          alt: "Profile portrait",
          aspectRatio: 1,
          minZoom: 0.5,
          onCropChange: (crop: ImageCropValue) => {
            changes.push(crop);
          },
          testId: "kb",
        }),
      ),
    );

    try {
      const viewport = view.getByTestId("kb-viewport");
      assert.equal(viewport.getAttribute("role"), "application");
      assert.ok((viewport.getAttribute("aria-label") ?? "").includes("Arrow keys pan"));

      const handle = view.getByTestId("kb-handle-se");
      const mask = view.getByTestId("kb-mask");
      assert.equal(mask.getAttribute("aria-hidden"), null);
      assert.equal(handle.getAttribute("role"), "slider");
      assert.equal(handle.getAttribute("tabindex"), "0");
      // Fallback 280px stage, 12px insets: the frame starts 256px wide.
      assert.equal(handle.getAttribute("aria-valuenow"), "256");
      assert.equal(mask.style.right, "12px");

      act(() => {
        handle.focus();
      });
      assert.ok(handle.style.boxShadow.startsWith("0 0 0 3px"));
      assert.equal(view.container.querySelector('[data-testid="kb-focus-ring"]'), null);

      act(() => {
        handle.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true }),
        );
      });
      // Shrinks by one 8px step from the bottom-right corner; the image is not panned.
      assert.equal(handle.getAttribute("aria-valuenow"), "248");
      assert.equal(mask.style.right, "20px");
      assert.equal(mask.style.bottom, "20px");
      const afterResize = changes.at(-1);
      assert.equal(afterResize?.offsetX, 0);
      assert.deepEqual(afterResize.frame, { x: 0.0429, y: 0.0429, width: 0.8857, height: 0.8857 });

      act(() => {
        viewport.focus();
      });
      assert.ok(view.getByTestId("kb-focus-ring").style.boxShadow.includes("3px"));

      // Zoom buttons stay focusable at the bounds, and reset returns to 100%, not to minZoom.
      const zoomOut = view.getByTestId("kb-zoom-out");
      act(() => {
        zoomOut.click();
      });
      act(() => {
        zoomOut.click();
      });
      assert.equal(view.getByTestId("kb-zoom-value").textContent, "50%");
      assert.equal(zoomOut.getAttribute("aria-disabled"), "true");
      assert.equal(zoomOut.hasAttribute("disabled"), false);
      act(() => {
        view.getByTestId("kb-reset").click();
      });
      assert.equal(view.getByTestId("kb-zoom-value").textContent, "100%");
    } finally {
      view.unmount();
    }
  });

  await it("clamps panning to the measured stage rather than a nominal width", async () => {
    const changes: ImageCropValue[] = [];

    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ImageCropper, {
          src: "https://example.com/wide.jpg",
          alt: "Wide",
          onCropChange: (crop: ImageCropValue) => {
            changes.push(crop);
          },
          testId: "wide",
        }),
      ),
    );

    try {
      // Report a 600px stage on the next measurement pass.
      const rect = {
        left: 0,
        top: 0,
        right: 600,
        bottom: 600,
        width: 600,
        height: 600,
        x: 0,
        y: 0,
      };
      Object.defineProperty(view.getByTestId("wide-stage"), "getBoundingClientRect", {
        configurable: true,
        value: () => ({ ...rect, toJSON: () => rect }),
      });
      await act(async () => {
        globalThis.window.dispatchEvent(new Event("resize"));
        await new Promise((resolve) => {
          setTimeout(resolve, 50);
        });
      });

      const viewport = view.getByTestId("wide-viewport");
      for (let i = 0; i < 4; i += 1) {
        act(() => {
          view.getByTestId("wide-zoom-in").click();
        });
      }
      assert.equal(view.getByTestId("wide-zoom-value").textContent, "200%");
      for (let i = 0; i < 20; i += 1) {
        act(() => {
          viewport.dispatchEvent(
            new KeyboardEvent("keydown", { key: "ArrowRight", shiftKey: true, bubbles: true }),
          );
        });
      }
      // (2 - 1) * 600 / 2 = 300; the old fixed 280px stage stopped at 140.
      assert.equal(changes.at(-1)?.offsetX, 300);
    } finally {
      view.unmount();
    }
  });

  await it("reports the pinched zoom with the pan that follows it in the same gesture step", () => {
    const changes: ImageCropValue[] = [];

    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ImageCropper, {
          src: "https://example.com/pinch.jpg",
          alt: "Pinch",
          onCropChange: (crop: ImageCropValue) => {
            changes.push(crop);
          },
          testId: "pinch",
        }),
      ),
    );

    try {
      const viewport = view.getByTestId("pinch-viewport");
      const pointer = (type: string, pointerId: number, clientX: number): void => {
        const event = new MouseEvent(type, { bubbles: true, clientX, clientY: 100 });
        Object.defineProperty(event, "pointerId", { value: pointerId });
        act(() => {
          viewport.dispatchEvent(event);
        });
      };

      pointer("pointerdown", 1, 100);
      pointer("pointerdown", 2, 200);
      // Fingers move from 100px apart to 200px apart: zoom doubles.
      pointer("pointermove", 2, 300);

      // The step emits zoom, then pan; the pan report used to carry the pre-pinch zoom.
      assert.equal(changes.at(-1)?.zoom, 2);
      assert.equal(view.getByTestId("pinch-zoom-value").textContent, "200%");
    } finally {
      view.unmount();
    }
  });

  await it("renders in SSR with alt text", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(ImageCropper, {
          src: "https://example.com/avatar.jpg",
          alt: "Avatar source",
        }),
      ),
    );
    assert.ok(html.includes('alt="Avatar source"'));
  });
});
