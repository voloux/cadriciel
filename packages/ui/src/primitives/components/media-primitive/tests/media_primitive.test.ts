import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import {
  MediaPrimitive,
  MediaPrimitiveController,
} from "../../../../../dist/primitives/components/media-primitive/index.web.js";

import type { ReactElement } from "react";

/** What is reported right away about a picture that the browser has already asked for. */
async function reportEarly(
  image: Partial<Record<"complete" | "naturalWidth" | "src", unknown>>,
  isDrawable = false,
): Promise<readonly boolean[]> {
  const reports: boolean[] = [];
  await MediaPrimitiveController.reportEarlyResult(
    {
      complete: image.complete !== false,
      decode: async () => {
        await (isDrawable ? Promise.resolve() : Promise.reject(new Error("EncodingError")));
      },
      getAttribute: () => (image.src === undefined ? "photo.jpg" : null),
      naturalWidth: Number(image.naturalWidth ?? 0),
    },
    (isLoaded) => {
      reports.push(isLoaded);
    },
  );
  return reports;
}

await describe("MediaPrimitive", async () => {
  await it("renders semantic alt with objectFit and decorative mode with aria-hidden", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(MediaPrimitive, {
          src: "https://example.com/photo.jpg",
          alt: "Mountain landscape",
          width: 320,
          height: 180,
          objectFit: "cover",
          testId: "media-semantic",
        }),
        createElement(MediaPrimitive, {
          src: "https://example.com/pattern.png",
          alt: "Ignored",
          decorative: true,
          testId: "media-decorative",
        }),
      ),
    );

    try {
      const semantic = tree.getByTestId("media-semantic");
      assert.equal(semantic.tagName, "IMG");
      assert.equal(semantic.getAttribute("alt"), "Mountain landscape");
      assert.equal(semantic.style.objectFit, "cover");

      const decorative = tree.getByTestId("media-decorative");
      assert.equal(decorative.getAttribute("alt"), "");
      assert.equal(decorative.getAttribute("aria-hidden"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("takes the size of the file on React Native, where images have none of their own", () => {
    const photo = { width: 1200, height: 800 };
    const resolve = MediaPrimitiveController.resolveNaturalSizeStyle;
    assert.equal(MediaPrimitiveController.needsNaturalSize({}), true);
    assert.equal(MediaPrimitiveController.needsNaturalSize({ width: "100%" }), true);
    assert.equal(MediaPrimitiveController.needsNaturalSize({ width: 40, height: 40 }), false);
    assert.equal(MediaPrimitiveController.needsNaturalSize({ width: 40, aspectRatio: 1 }), false);
    assert.equal(MediaPrimitiveController.needsNaturalSize({ flex: 1 }), false);
    assert.deepEqual(resolve(photo, {}), { width: 1200, aspectRatio: 1.5 });
    assert.deepEqual(resolve(photo, { height: 200 }), { aspectRatio: 1.5 });
    assert.deepEqual(resolve(photo, { maxWidth: 300 }), { width: 300, aspectRatio: 1.5 });
    assert.deepEqual(resolve(photo, { maxWidth: 900, maxHeight: 400 }), {
      width: 600,
      aspectRatio: 1.5,
    });
    assert.deepEqual(resolve({ width: 0, height: 0 }, {}), {});
  });

  await it("tells about pictures that a page from the server has loaded before", async () => {
    assert.deepEqual(await reportEarly({ naturalWidth: 1200 }), [true]);
    assert.deepEqual(await reportEarly({}), [false], "it has failed");
    assert.deepEqual(await reportEarly({}, true), [true], "a drawing without a size of its own");
    assert.deepEqual(await reportEarly({ complete: false }), [], "its events are still to come");
    assert.deepEqual(await reportEarly({ src: "" }), [], "there is no picture");
  });

  await it("tells the size of the loaded file", () => {
    const sizes: unknown[] = [];
    const renderImage = (src: string): ReactElement =>
      createElement(MediaPrimitive, {
        src,
        alt: "Photo",
        testId: "sized",
        onLoad: (size: unknown) => {
          sizes.push(size);
        },
      });
    const tree = DomTestController.renderWeb(renderImage("https://example.com/photo.jpg"));
    try {
      const image = tree.getByTestId("sized");
      const load = (width: number): void => {
        Object.defineProperty(image, "naturalWidth", { configurable: true, value: width });
        Object.defineProperty(image, "naturalHeight", { configurable: true, value: 800 });
        act(() => {
          image.dispatchEvent(new Event("load"));
        });
      };
      load(1200);
      load(1200);
      assert.deepEqual(sizes.splice(0), [{ width: 1200, height: 800 }], "once for each file");
      tree.rerender(renderImage("https://example.com/drawing.svg"));
      load(0);
      assert.deepEqual(sizes, [null]);
      assert.equal(MediaPrimitiveController.readNaturalSize(undefined), null);
    } finally {
      tree.unmount();
    }
  });
});
