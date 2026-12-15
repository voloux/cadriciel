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
