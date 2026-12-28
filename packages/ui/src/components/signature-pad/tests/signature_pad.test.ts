import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  computeStrokeWidth,
  SignaturePad,
  SignaturePadController,
  SignaturePadModel,
} from "../../../../dist/components/signature-pad/index.js";

function dispatchCanvasPointer(
  element: HTMLElement,
  type: "pointerdown" | "pointermove" | "pointerup",
  clientX: number,
  clientY: number,
): void {
  act(() => {
    element.dispatchEvent(
      new MouseEvent(type, { bubbles: true, cancelable: true, clientX, clientY }),
    );
  });
}

await describe("SignaturePad", async () => {
  await it("records bezier strokes, supports undo/clear, and exports SVG paths", () => {
    let latestPaths: readonly string[] = [];
    let exportedPaths: readonly string[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SignaturePad, {
          width: 320,
          height: 160,
          testId: "sig",
          onChange: (paths) => {
            latestPaths = paths;
          },
          onExport: (paths) => {
            exportedPaths = paths;
          },
        }),
      ),
    );

    try {
      const canvas = tree.getByTestId("sig-canvas");
      dispatchCanvasPointer(canvas, "pointerdown", 20, 80);
      dispatchCanvasPointer(canvas, "pointermove", 80, 60);
      dispatchCanvasPointer(canvas, "pointermove", 140, 90);
      dispatchCanvasPointer(canvas, "pointerup", 140, 90);

      assert.equal(latestPaths.length, 1);
      assert.ok((latestPaths[0] ?? "").startsWith("M 20 80"));
      assert.ok((latestPaths[0] ?? "").includes("C "));

      act(() => {
        tree.getByTestId("sig-export").click();
      });
      assert.deepEqual(exportedPaths, latestPaths);

      act(() => {
        tree.getByTestId("sig-undo").click();
      });
      assert.equal(latestPaths.length, 0);

      dispatchCanvasPointer(canvas, "pointerdown", 30, 50);
      dispatchCanvasPointer(canvas, "pointermove", 100, 50);
      dispatchCanvasPointer(canvas, "pointerup", 100, 50);
      assert.equal(latestPaths.length, 1);

      act(() => {
        tree.getByTestId("sig-clear").click();
      });
      assert.equal(latestPaths.length, 0);
    } finally {
      tree.unmount();
    }
  });

  await it("computes velocity-sensitive stroke width and renders baseline guide in SSR", () => {
    const slowWidth = computeStrokeWidth(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
      500,
      1.5,
      4.5,
    );
    const fastWidth = computeStrokeWidth(
      [
        { x: 0, y: 0 },
        { x: 300, y: 0 },
      ],
      50,
      1.5,
      4.5,
    );
    assert.ok(slowWidth > fastWidth);

    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(SignaturePad, { width: 300, height: 150, showBaseline: true }),
      ),
    );
    assert.ok(html.includes("<svg"));
    assert.ok(html.includes("Export SVG"));
  });

  await it("maps pointer positions through the fitted viewBox when the pad is narrower than its width", () => {
    let latestPaths: readonly string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SignaturePad, {
          width: 320,
          height: 160,
          testId: "narrow",
          onChange: (paths) => {
            latestPaths = paths;
          },
        }),
      ),
    );

    try {
      // The given width holds next to long text, but not beyond the container.
      const { style } = tree.getByTestId("narrow");
      assert.deepEqual([style.maxWidth, style.flexShrink], ["100%", "0"]);

      const canvas = tree.getByTestId("narrow-canvas");
      // A 320x160 pad squeezed into 160px: the SVG scales by 0.5 and is centred vertically.
      Object.defineProperty(canvas, "getBoundingClientRect", {
        configurable: true,
        value: () => ({
          left: 0,
          top: 0,
          right: 160,
          bottom: 160,
          x: 0,
          y: 0,
          width: 160,
          height: 160,
        }),
      });
      dispatchCanvasPointer(canvas, "pointerdown", 80, 80);
      dispatchCanvasPointer(canvas, "pointermove", 100, 80);
      dispatchCanvasPointer(canvas, "pointerup", 100, 80);
      assert.ok((latestPaths[0] ?? "").startsWith("M 160 80"), latestPaths[0]);

      assert.ok(
        (tree.getByTestId("narrow-export").getAttribute("aria-label") ?? "").includes("Export SVG"),
      );
    } finally {
      tree.unmount();
    }
  });

  await it("records, undoes, redoes, and clears strokes via SignaturePadModel and SignaturePadController", () => {
    const model = new SignaturePadModel(320, 160, 1.5, 4.5);
    const controller = new SignaturePadController(model);
    controller.handlePointerDown({ clientX: 10, clientY: 20 });
    controller.handlePointerMove({ clientX: 60, clientY: 40 });
    controller.finalizeStroke();
    assert.equal(controller.getState().strokes.length, 1);
    assert.equal(controller.handleUndo(), true);
    assert.equal(controller.getState().strokes.length, 0);
    assert.equal(controller.handleRedo(), true);
    assert.equal(controller.getState().strokes.length, 1);
    assert.equal(controller.handleClear(), true);
    assert.equal(controller.getState().strokes.length, 0);
  });
});
