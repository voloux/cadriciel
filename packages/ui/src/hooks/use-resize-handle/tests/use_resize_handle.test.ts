import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { useResizeHandle } from "../../../../dist/hooks/use-resize-handle/index.js";

import type { ReactElement } from "react";

import type { VolouxConfig } from "@voloux/ui/config";

function createTestConfig(overrides: Partial<VolouxConfig> = {}): VolouxConfig {
  return {
    version: "1.0",
    preset: "flat",
    palette: { brand: "#2563eb", neutral: "#64748b" },
    typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
    geometry: { spacingUnit: 4, radiusBase: 8 },
    ...overrides,
  };
}

function attachMockVibrate(): {
  readonly calls: Array<number | readonly number[]>;
  readonly restore: () => void;
} {
  const calls: Array<number | readonly number[]> = [];
  const target = globalThis.navigator;
  const originalDescriptor = Object.getOwnPropertyDescriptor(target, "vibrate");
  const mockVibrate = (pattern: number | readonly number[]): boolean => {
    calls.push(pattern);
    return true;
  };

  Object.defineProperty(target, "vibrate", {
    configurable: true,
    writable: true,
    value: mockVibrate,
  });

  const restore = (): void => {
    if (originalDescriptor !== undefined) {
      Object.defineProperty(target, "vibrate", originalDescriptor);
    } else {
      Reflect.deleteProperty(target, "vibrate");
    }
  };

  return { calls, restore };
}

type ResizeSnapshot = ReturnType<typeof useResizeHandle>;

function useResizeProbe(props: {
  readonly orientation: "horizontal" | "vertical";
  readonly size: number;
  readonly defaultSize: number;
  readonly minSize: number;
  readonly maxSize: number;
  readonly step?: number | undefined;
  readonly enabled?: boolean | undefined;
  readonly snapPoints?: readonly number[] | undefined;
  readonly direction?: "ltr" | "rtl" | undefined;
  readonly formatHud?: ((size: number) => string) | undefined;
  readonly onSizeChange: (nextSize: number) => void;
  readonly onResizeEnd?: ((finalSize: number) => void) | undefined;
  readonly onCapture: (value: ResizeSnapshot) => void;
}): null {
  const value = useResizeHandle({
    orientation: props.orientation,
    size: props.size,
    defaultSize: props.defaultSize,
    minSize: props.minSize,
    maxSize: props.maxSize,
    step: props.step,
    enabled: props.enabled,
    snapPoints: props.snapPoints,
    direction: props.direction,
    formatHud: props.formatHud,
    onSizeChange: props.onSizeChange,
    onResizeEnd: props.onResizeEnd,
  });
  props.onCapture(value);
  return null;
}

/** The size of a panel of 200px after its handle is dragged 40px to the right. */
function sizeAfterDrag(direction: "ltr" | "rtl" | undefined): number | undefined {
  let snapshot: ResizeSnapshot | undefined;
  const sizes: number[] = [];
  const view = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: createTestConfig({ layout: { direction: "rtl" } }) },
      createElement(useResizeProbe, {
        orientation: "horizontal",
        size: 200,
        defaultSize: 200,
        minSize: 100,
        maxSize: 400,
        direction,
        onSizeChange: (next) => {
          sizes.push(next);
        },
        onCapture: (value) => {
          snapshot = value;
        },
      }),
    ),
  );
  try {
    act(() => {
      snapshot?.handlers.onPointerDown({ pointerId: 1, clientX: 300, clientY: 10 });
    });
    act(() => {
      snapshot?.handlers.onPointerMove({ pointerId: 1, clientX: 340, clientY: 10 });
    });
    return sizes.at(-1);
  } finally {
    view.unmount();
  }
}

await describe("useResizeHandle", async () => {
  await it("follows the direction of the page, or the one of a layout that keeps its own", () => {
    assert.equal(sizeAfterDrag(undefined), 160);
    assert.equal(sizeAfterDrag("rtl"), 160);
    // Code reads from left to right on every page.
    assert.equal(sizeAfterDrag("ltr"), 240);
  });

  await it("ends with the mouse button, or with the panel it resizes", () => {
    let snapshot: ResizeSnapshot | undefined;
    const sizes: number[] = [];
    const ends: number[] = [];
    const renderHandle = (enabled: boolean): ReactElement =>
      createElement(
        VolouxProvider,
        { config: createTestConfig() },
        createElement(useResizeProbe, {
          orientation: "horizontal",
          size: 200,
          defaultSize: 200,
          minSize: 100,
          maxSize: 400,
          enabled,
          onSizeChange: (next) => {
            sizes.push(next);
          },
          onResizeEnd: (size) => {
            ends.push(size);
          },
          onCapture: (value) => {
            snapshot = value;
          },
        }),
      );
    const view = DomTestController.renderWeb(renderHandle(true));
    const mouse = { pointerId: 1, pointerType: "mouse", clientY: 10 };
    const isResizing = (): boolean | undefined => snapshot?.isResizing;
    const press = (): void => {
      act(() => {
        snapshot?.handlers.onPointerDown({ ...mouse, buttons: 1, clientX: 200 });
      });
      assert.equal(isResizing(), true);
    };
    const move = (clientX: number, buttons: number): void => {
      act(() => {
        snapshot?.handlers.onPointerMove({ ...mouse, buttons, clientX });
      });
    };
    try {
      press();
      move(240, 1);
      move(300, 0);
      move(320, 0);
      assert.deepEqual([sizes.splice(0), ends.splice(0)], [[240], [240]]);
      assert.equal(isResizing(), false);

      press();
      view.rerender(renderHandle(false));
      view.rerender(renderHandle(true));
      assert.equal(isResizing(), false);
      move(260, 1);
      assert.deepEqual([sizes, ends], [[], []], "the panel was closed and opened again");
    } finally {
      view.unmount();
    }
  });

  await it("supports pointer drag, snapping, keyboard modifiers, double-click reset, and global disable", () => {
    let snapshot: ResizeSnapshot | undefined;
    const sizes: number[] = [];
    const ends: number[] = [];

    const onCapture = (value: ResizeSnapshot): void => {
      snapshot = value;
    };

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: createTestConfig({
            interaction: {
              haptics: "standard",
              resizing: {
                enabled: true,
                handleHitWidthPx: 14,
                snapToGridPx: 10,
                doubleClickReset: true,
                showDimensionHud: true,
              },
            },
          }),
        },
        createElement(useResizeProbe, {
          orientation: "horizontal",
          size: 200,
          defaultSize: 240,
          minSize: 100,
          maxSize: 400,
          step: 16,
          onSizeChange: (next) => {
            sizes.push(next);
          },
          onResizeEnd: (finalSize) => {
            ends.push(finalSize);
          },
          onCapture,
        }),
      ),
    );
    const vibrateMock = attachMockVibrate();

    try {
      assert.ok(snapshot !== undefined);
      assert.equal(snapshot.hitWidthPx, 14);
      assert.equal(snapshot.hudLabel, "200px");
      assert.equal(snapshot.showHud, false);

      act(() => {
        snapshot?.handlers.onPointerDown({ pointerId: 1, clientX: 200, clientY: 10 });
      });
      assert.equal(snapshot.isResizing, true);
      assert.equal(snapshot.showHud, true);

      act(() => {
        snapshot?.handlers.onPointerMove({ pointerId: 1, clientX: 223, clientY: 10 });
      });
      // 200 + 23 = 223 snapped to 10px grid -> 220
      assert.equal(sizes.at(-1), 220);

      act(() => {
        snapshot?.handlers.onPointerUp({ pointerId: 1, clientX: 223, clientY: 10 });
      });
      assert.equal(snapshot.isResizing, false);
      assert.equal(ends.at(-1), 220);

      // Keyboard coarse (Shift+ArrowRight: 200 + 64 = 264) and fine (Alt+ArrowLeft: 200 - 4 = 196)
      act(() => {
        snapshot?.handlers.onKeyDown({ key: "ArrowRight", shiftKey: true });
      });
      assert.equal(sizes.at(-1), 264);

      act(() => {
        snapshot?.handlers.onKeyDown({ key: "ArrowLeft", altKey: true });
      });
      assert.equal(sizes.at(-1), 196);

      act(() => {
        snapshot?.handlers.onKeyDown({ key: "Home" });
      });
      assert.equal(sizes.at(-1), 100);

      act(() => {
        snapshot?.handlers.onDoubleClick();
      });
      assert.equal(sizes.at(-1), 240);
      assert.ok(vibrateMock.calls.length >= 2);

      // Disabled via config
      const countBeforeDisable = sizes.length;
      view.rerender(
        createElement(
          VolouxProvider,
          { config: createTestConfig({ interaction: { resizing: { enabled: false } } }) },
          createElement(useResizeProbe, {
            orientation: "horizontal",
            size: 200,
            defaultSize: 240,
            minSize: 100,
            maxSize: 400,
            onSizeChange: (next) => {
              sizes.push(next);
            },
            onCapture,
          }),
        ),
      );

      act(() => {
        snapshot?.handlers.onKeyDown({ key: "ArrowRight" });
        snapshot?.handlers.onDoubleClick();
      });
      assert.equal(sizes.length, countBeforeDisable);
    } finally {
      vibrateMock.restore();
      view.unmount();
    }
  });
});
