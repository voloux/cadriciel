import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, createRef } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useAnchoredPanel } from "../../../../dist/hooks/use-anchored-panel/index.js";

import type { ReactElement } from "react";

const anchorRef = createRef<HTMLDivElement>();

type PanelPosition = ReturnType<typeof useAnchoredPanel>;
type PanelOptions = Omit<Parameters<typeof useAnchoredPanel>[0], "anchorRef" | "open" | "zIndex">;

const WINDOW_WIDTH = 1024;
const WINDOW_HEIGHT = 768;

function useAnchoredPanelProbe(props: {
  readonly open: boolean;
  readonly options: PanelOptions;
  readonly onCapture: (value: PanelPosition) => void;
}): ReactElement {
  const position = useAnchoredPanel({ anchorRef, open: props.open, zIndex: 200, ...props.options });
  props.onCapture(position);
  return createElement("div", { ref: anchorRef });
}

function rectOf(x: number, y: number, width: number, height: number): object {
  return { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height };
}

/** Opens a panel at an anchor of 200 × 40 pixels, and tells where it goes once it is measured. */
function openPanel(
  anchor: { readonly x: number; readonly y: number },
  panel: { readonly width: number; readonly height: number },
  options: PanelOptions,
  direction: "ltr" | "rtl" = "ltr",
): PanelPosition {
  const captured: PanelPosition[] = [];
  const element = (open: boolean): ReactElement =>
    createElement(
      VolouxProvider,
      { config: { preset: "elevated", layout: { direction } } },
      createElement(useAnchoredPanelProbe, {
        open,
        options,
        onCapture: (value) => {
          captured.push(value);
        },
      }),
    );
  const tree = DomTestController.renderWeb(element(false));
  try {
    assert.ok(anchorRef.current !== null);
    Object.defineProperty(anchorRef.current, "getBoundingClientRect", {
      value: () => rectOf(anchor.x, anchor.y, 200, 40),
    });
    tree.rerender(element(true));
    act(() => {
      captured.at(-1)?.onMeasure({ x: 0, y: 0, ...panel });
    });
    const position = captured.at(-1);
    assert.ok(position !== undefined);
    return position;
  } finally {
    tree.unmount();
  }
}

await describe("useAnchoredPanel", async () => {
  await it("opens below the anchor and as wide as it", () => {
    const position = openPanel({ x: 100, y: 100 }, { width: 200, height: 280 }, { offset: 4 });
    assert.equal(position.opensUpward, false);
    assert.equal(position.style.top, "100%");
    assert.equal(position.style.marginTop, 4);
    assert.equal(position.style.left, 0);
    assert.equal(position.style.right, 0);
    assert.equal(position.style.zIndex, 200);
  });

  await it("opens upward near the lower edge of the window, and no taller than the room there", () => {
    const options = { offset: 4, maxHeight: 280 };
    const low = openPanel({ x: 100, y: 650 }, { width: 200, height: 280 }, options);
    assert.equal(low.opensUpward, true);
    assert.equal(low.style.bottom, "100%");
    assert.equal(low.style.marginBottom, 4);
    assert.equal(low.maxHeight, 280);

    const tall = openPanel({ x: 100, y: 400 }, { width: 200, height: 900 }, { offset: 4 });
    assert.equal(tall.opensUpward, true);
    assert.ok(tall.maxHeight <= 400 - 4, `${String(tall.maxHeight)}px above an anchor at 400px`);
    assert.ok(tall.maxHeight > 300);
  });

  await it("stays on the side it is on while a filter makes the list shorter", () => {
    const captured: PanelPosition[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(useAnchoredPanelProbe, {
          open: false,
          options: { offset: 4 },
          onCapture: (value) => {
            captured.push(value);
          },
        }),
      ),
    );
    try {
      assert.ok(anchorRef.current !== null);
      Object.defineProperty(anchorRef.current, "getBoundingClientRect", {
        value: () => rectOf(100, 600, 200, 40),
      });
      tree.rerender(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated" } },
          createElement(useAnchoredPanelProbe, {
            open: true,
            options: { offset: 4 },
            onCapture: (value) => {
              captured.push(value);
            },
          }),
        ),
      );
      act(() => {
        captured.at(-1)?.onMeasure({ x: 0, y: 0, width: 200, height: 280 });
      });
      assert.equal(captured.at(-1)?.opensUpward, true);
      act(() => {
        captured.at(-1)?.onMeasure({ x: 0, y: 0, width: 200, height: 40 });
      });
      assert.equal(captured.at(-1)?.opensUpward, true);
    } finally {
      tree.unmount();
    }
  });

  await it("lines up a panel with the width of its content, and keeps it in the window", () => {
    const wide = { width: 320, height: 200 };
    const end = openPanel({ x: 500, y: 100 }, wide, { offset: 4, align: "end" });
    // The right edges meet at 700px, so the panel starts 120px before its anchor.
    assert.equal(end.style.left, -120);
    assert.equal(end.style.width, "max-content");

    const start = openPanel({ x: 500, y: 100 }, wide, { offset: 4, align: "start" });
    assert.equal(start.style.left, 0);
    const mirrored = openPanel({ x: 500, y: 100 }, wide, { offset: 4, align: "start" }, "rtl");
    assert.equal(mirrored.style.left, -120);

    const atEdge = openPanel({ x: 800, y: 100 }, wide, { offset: 4, align: "start" });
    const left = 800 + Number(atEdge.style.left);
    assert.ok(left + wide.width <= WINDOW_WIDTH, `ends at ${String(left + wide.width)}px`);
  });

  await it("attaches a sheet to the lower edge of the window", () => {
    const sheet = openPanel(
      { x: 100, y: 100 },
      { width: 200, height: 280 },
      { offset: 4, sheet: true },
    );
    assert.equal(sheet.isSheet, true);
    assert.equal(sheet.style.position, "fixed");
    assert.equal(sheet.style.bottom, 0);
    assert.ok(sheet.maxHeight < WINDOW_HEIGHT);
    assert.ok(sheet.maxHeight > WINDOW_HEIGHT * 0.9);
  });

  await it("gives a sheet the whole window when a phone is turned while a panel is open", () => {
    const captured: PanelPosition[] = [];
    const element = (open: boolean, sheet = false): ReactElement =>
      createElement(
        VolouxProvider,
        null,
        createElement(useAnchoredPanelProbe, {
          open,
          options: { offset: 4, sheet },
          onCapture: (value) => {
            captured.push(value);
          },
        }),
      );
    const tree = DomTestController.renderWeb(element(false));
    try {
      assert.ok(anchorRef.current !== null);
      Object.defineProperty(anchorRef.current, "getBoundingClientRect", {
        value: () => rectOf(100, 400, 200, 40),
      });
      tree.rerender(element(true));
      assert.ok((captured.at(-1)?.maxHeight ?? 0) < WINDOW_HEIGHT * 0.6, "beside the anchor");
      tree.rerender(element(true, true));
      assert.ok((captured.at(-1)?.maxHeight ?? 0) > WINDOW_HEIGHT * 0.9);
    } finally {
      tree.unmount();
    }
  });

  await it("lets presses through while it is inert", () => {
    const options = { offset: 4, inert: true };
    const position = openPanel({ x: 100, y: 100 }, { width: 200, height: 40 }, options);
    assert.equal(position.style.pointerEvents, "none");
  });
});
