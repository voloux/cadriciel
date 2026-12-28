import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  ImageCropper,
  ImageCropperController,
  ImageCropperModel,
  ImageCropperStyleResolver,
} from "../../../../dist/components/image-cropper/index.js";

import type { ReactElement } from "react";

import type { ImageCropValue } from "../../../../dist/components/image-cropper/index.js";

const CROP_OPTIONS = {
  aspectRatio: 1,
  circularMask: false,
  minZoom: 1,
  maxZoom: 3,
  resizeSnapPx: 0,
  reducedMotion: false,
} as const;

function renderPicture(name: string): ReactElement {
  return createElement(
    VolouxProvider,
    { config: { preset: "elevated" } },
    createElement(ImageCropper, {
      src: `https://example.com/${name}`,
      alt: "Wide",
      testId: "reach",
    }),
  );
}

await describe("ImageCropper", async () => {
  await it("adjusts zoom, rotates 90 degrees, straightens, and shows rule-of-thirds overlay during manipulation", () => {
    const changes: ImageCropValue[] = [];

    const view = DomTestController.renderWeb(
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

    const view = DomTestController.renderWeb(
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

    const view = DomTestController.renderWeb(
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
      assert.equal(changes.at(-1)?.offsetX, 300);
    } finally {
      view.unmount();
    }
  });

  await it("zooms once into the place of a double tap, and back to 100%", async () => {
    const changes: ImageCropValue[] = [];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ImageCropper, {
          src: "https://example.com/tap.jpg",
          alt: "Tap",
          minZoom: 0.5,
          onCropChange: (crop: ImageCropValue) => {
            changes.push(crop);
          },
          testId: "tap",
        }),
      ),
    );
    try {
      const rect = { left: 0, top: 0, right: 600, bottom: 600, width: 600, height: 600 };
      for (const testId of ["tap-stage", "tap-viewport"]) {
        Object.defineProperty(view.getByTestId(testId), "getBoundingClientRect", {
          configurable: true,
          value: () => ({ ...rect, x: 0, y: 0, toJSON: () => rect }),
        });
      }
      await act(async () => {
        globalThis.window.dispatchEvent(new Event("resize"));
        await new Promise((resolve) => {
          setTimeout(resolve, 50);
        });
      });
      const viewport = view.getByTestId("tap-viewport");
      let clock = 1000;
      const doubleTap = (): readonly number[] => {
        changes.length = 0;
        for (const type of ["pointerdown", "pointerup", "click", "pointerdown", "pointerup"]) {
          const at = { bubbles: true, clientX: 450, clientY: 300, pointerId: 1 };
          const event = new PointerEvent(type, at);
          clock += 20;
          Object.defineProperty(event, "timeStamp", { value: clock });
          act(() => {
            viewport.dispatchEvent(event);
          });
        }
        act(() => {
          viewport.click();
        });
        const [{ zoom, offsetX, offsetY } = { zoom: 0, offsetX: 0, offsetY: 0 }] = changes;
        return [changes.length, zoom, offsetX, offsetY];
      };
      assert.deepEqual(doubleTap(), [1, 2, -150, 0]);
      assert.deepEqual(doubleTap(), [1, 1, 0, 0]);
    } finally {
      view.unmount();
    }
  });

  await it("zooms with two quick clicks on the picture, not with those on a corner", () => {
    const zooms: number[] = [];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { interaction: { gestures: { pinchZoom: false } } } },
        createElement(ImageCropper, {
          src: "https://example.com/corner.jpg",
          alt: "Corner",
          onCropChange: ({ zoom }: ImageCropValue) => {
            zooms.push(zoom);
          },
          testId: "corner",
        }),
      ),
    );
    const clickTwice = (testId: string): readonly number[] => {
      for (let click = 0; click < 2; click += 1) {
        act(() => {
          view.getByTestId(testId).click();
        });
      }
      return zooms.splice(0);
    };
    try {
      assert.deepEqual(clickTwice("corner-handle-nw"), []);
      assert.deepEqual(clickTwice("corner-viewport"), [2]);
    } finally {
      view.unmount();
    }
  });

  await it("reports the pinched zoom with the pan that follows it in the same gesture step", () => {
    const changes: ImageCropValue[] = [];

    const view = DomTestController.renderWeb(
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
      pointer("pointermove", 2, 300);

      assert.equal(changes.at(-1)?.zoom, 2);
      assert.equal(view.getByTestId("pinch-zoom-value").textContent, "200%");
    } finally {
      view.unmount();
    }
  });

  await it("renders in SSR with alt text", () => {
    const html = DomTestController.renderSsr(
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

  await it("manages crop transforms and frame geometry via ImageCropperModel and ImageCropperController", () => {
    const model = new ImageCropperModel({
      aspectRatio: 1,
      circularMask: false,
      minZoom: 1,
      maxZoom: 3,
      resizeSnapPx: 8,
      reducedMotion: false,
    });
    const controller = new ImageCropperController(model);
    controller.handleZoomDelta(0.5);
    assert.equal(controller.getState().activeZoom, 1.5);
    controller.handleRotate90();
    assert.equal(controller.getState().activeRotation, 90);
    controller.handleReset();
    assert.equal(controller.getState().activeZoom, 1);
    assert.equal(controller.getState().activeRotation, 0);
    assert.equal(typeof ImageCropperStyleResolver.resolve, "function");
  });

  await it("covers the crop at every angle, and goes back to the chosen zoom", () => {
    const model = new ImageCropperModel({ ...CROP_OPTIONS, aspectRatio: 2 });
    const read = (): readonly number[] => {
      const { zoom, rotation, straightenAngle } = model.getCropValue();
      return [zoom, rotation, straightenAngle];
    };
    // Lying on its side, a picture twice as wide as high needs double the size.
    model.applyRotate90();
    assert.deepEqual(read(), [2, 90, 0]);
    assert.equal(model.getState().minZoom, 2);
    model.applyRotate90();
    assert.deepEqual(read(), [1, 180, 0]);
    model.applyStraightenDelta(10);
    assert.deepEqual(read(), [1.34, 180, 10]);
    model.applyStraightenDelta(-10);
    assert.deepEqual(read(), [1, 180, 0]);
    model.applyZoom(1.5);
    model.applyStraightenDelta(10);
    assert.deepEqual(read(), [1.5, 180, 10]);

    // An app that allows empty edges gets them from zooming out, and never from a turn.
    const loose = new ImageCropperModel({ ...CROP_OPTIONS, aspectRatio: 2, minZoom: 0.5 });
    loose.applyRotate90();
    assert.equal(loose.getState().activeZoom, 2);
    loose.applyZoom(0.2);
    assert.equal(loose.getState().activeZoom, 1);
    loose.applyRotate90();
    assert.equal(loose.getState().activeZoom, 1);
    loose.applyZoom(0.6);
    loose.applyStraightenDelta(10);
    assert.equal(loose.getState().activeZoom, 0.67);
  });

  await it("lets every part of a wide or tall picture be moved into the crop", () => {
    const view = DomTestController.renderWeb(renderPicture("wide.jpg"));
    try {
      const image = view.getByTestId("reach-image");
      const press = (key: string): void => {
        for (let count = 0; count < 20; count += 1) {
          act(() => {
            view
              .getByTestId("reach-viewport")
              .dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey: true, bubbles: true }));
          });
        }
      };
      const load = (name: string, width: number, height: number): readonly string[] => {
        view.rerender(renderPicture(name));
        Object.defineProperty(image, "naturalWidth", { configurable: true, value: width });
        Object.defineProperty(image, "naturalHeight", { configurable: true, value: height });
        act(() => {
          image.dispatchEvent(new Event("load"));
        });
        // Counted from the side where the text starts, as a wide picture does in the flow.
        const start = image.style.getPropertyValue("inset-inline-start");
        const { top, width: shownWidth, height: shownHeight } = image.style;
        return [start, top, shownWidth, shownHeight];
      };
      const readTransform = (): string => view.getByTestId("reach-transform").style.transform;
      // In the flow, the picture gives a container that hugs the cropper its width.
      assert.equal(image.style.position, "relative");

      press("ArrowRight");
      assert.ok(readTransform().startsWith("translate(0px, 0px)"));
      // The stage is 280px wide here, and the picture 420px.
      assert.deepEqual(load("wide.jpg", 600, 400), ["-25%", "0%", "150%", "100%"]);
      press("ArrowRight");
      press("ArrowDown");
      assert.ok(readTransform().startsWith("translate(70px, 0px)"), readTransform());
      assert.deepEqual(load("tall.jpg", 300, 600), ["0%", "-50%", "100%", "200%"]);
      press("ArrowUp");
      assert.ok(readTransform().startsWith("translate(0px, -140px)"), readTransform());
      // Some drawings have no size of their own.
      assert.deepEqual(load("drawing.svg", 0, 0), ["0%", "-50%", "100%", "200%"]);
    } finally {
      view.unmount();
    }
  });

  await it("tells the app once of a crop that its own props have changed", () => {
    const changes: ImageCropValue[] = [];
    const render = (props: Partial<Parameters<typeof ImageCropper>[0]>): ReactElement =>
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ImageCropper, {
          src: "https://example.com/props.jpg",
          alt: "Props",
          aspectRatio: 2,
          onCropChange: (crop: ImageCropValue) => {
            changes.push(crop);
          },
          testId: "props",
          ...props,
        }),
      );
    const readChanges = (): ReadonlyArray<readonly number[]> =>
      changes.splice(0).map(({ zoom, rotation, offsetX }) => [zoom, rotation, offsetX]);
    const view = DomTestController.renderWeb(render({}));
    try {
      assert.deepEqual(readChanges(), []);
      view.rerender(render({ rotation: 90 }));
      view.rerender(render({ rotation: 90 }));
      assert.deepEqual(readChanges(), [[2, 90, 0]]);
      view.rerender(render({ rotation: 0 }));
      assert.deepEqual(readChanges(), [[1, 0, 0]]);

      // A zoom from the app is taken as it is. Less of it leaves less room to move the picture.
      view.rerender(render({ rotation: 0, zoom: 2 }));
      assert.deepEqual(readChanges(), []);
      act(() => {
        for (let count = 0; count < 20; count += 1) {
          view
            .getByTestId("props-viewport")
            .dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
        }
      });
      assert.deepEqual(readChanges().at(-1), [2, 0, 140]);
      view.rerender(render({ rotation: 0, zoom: 1.5 }));
      view.rerender(render({ rotation: 0, zoom: 1.5 }));
      assert.deepEqual(readChanges(), [[1.5, 0, 70]]);
      view.rerender(render({ rotation: 90, zoom: 1.5 }));
      assert.equal(view.getByTestId("props-zoom-value").textContent, "150%");
      assert.deepEqual(readChanges(), [[1.5, 90, 0]]);

      // An app that keeps its own zoom hears of each press, and of nothing else.
      act(() => {
        view.getByTestId("props-zoom-in").click();
      });
      view.rerender(render({ rotation: 90, zoom: 1.5 }));
      assert.equal(readChanges().length, 1);
      assert.equal(view.getByTestId("props-zoom-value").textContent, "150%");
    } finally {
      view.unmount();
    }
  });

  await it("applies limits that change later, and keeps the same part in view on a new stage", () => {
    const model = new ImageCropperModel(CROP_OPTIONS);
    model.applyStageMeasure({ width: 400, height: 400 });
    model.applyZoom(3);
    model.applyPan(200, -400);
    model.applyStageMeasure({ width: 200, height: 200 });
    assert.deepEqual(
      [model.getState().offsetX, model.getState().offsetY, model.getCropValue().stage],
      [100, -200, { width: 200, height: 200 }],
    );
    model.syncOptions({ ...CROP_OPTIONS, maxZoom: 2 });
    const { activeZoom, offsetX, offsetY } = model.getState();
    assert.deepEqual([activeZoom, offsetX, offsetY], [2, 100, -100]);
    model.syncOptions({ ...CROP_OPTIONS, minZoom: 2.5 });
    assert.equal(model.getState().activeZoom, 3);
  });
});
