import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, createRef } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useNarrowContainer } from "../../../../dist/hooks/use-narrow-container/index.js";

import type { RefObject } from "react";

type ResizeCallback = (
  entries: ReadonlyArray<{ readonly contentRect: { readonly width: number } }>,
) => void;

const WIDE_LAYOUT_PX = 600;

function useNarrowProbe(props: {
  readonly elementRef: RefObject<unknown>;
  readonly onCapture: (isNarrow: boolean) => void;
}): null {
  const isNarrow = useNarrowContainer(props.elementRef);
  props.onCapture(isNarrow);
  return null;
}

await describe("useNarrowContainer", async () => {
  await it("follows the container instead of the viewport and does not flicker at the edge", () => {
    // The DOM environment brings a ResizeObserver of its own, so it has to exist first.
    const view = DomTestController.renderWeb(createElement("main"));
    const original = Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver");
    let notify: ResizeCallback | undefined;
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      writable: true,
      value: class {
        constructor(callback: ResizeCallback) {
          notify = callback;
        }
        observe(): void {
          // The test reports sizes itself.
        }
        disconnect(): void {
          notify = undefined;
        }
      },
    });

    try {
      const element = document.createElement("div");
      view.container.append(element);
      const elementRef = createRef<unknown>();
      elementRef.current = element;
      let isNarrow = false;
      view.rerender(
        createElement(useNarrowProbe, {
          elementRef,
          onCapture: (next: boolean) => {
            isNarrow = next;
          },
        }),
      );

      let share = 1;
      const resizeContainer = (width: number): boolean => {
        const visibleWidth = Math.min(width * share, WIDE_LAYOUT_PX);
        Object.defineProperties(element, {
          clientWidth: { configurable: true, value: visibleWidth },
          scrollWidth: { configurable: true, value: isNarrow ? visibleWidth : WIDE_LAYOUT_PX },
        });
        act(() => {
          notify?.([{ contentRect: { width } }]);
        });
        return isNarrow;
      };

      assert.equal(resizeContainer(900), false);
      assert.equal(resizeContainer(420), true);
      assert.equal(resizeContainer(500), true);
      assert.equal(resizeContainer(WIDE_LAYOUT_PX), true);
      assert.equal(resizeContainer(700), false);

      // In one of two columns, the container is wide enough for the layout but the column is not.
      share = 0.5;
      assert.equal(resizeContainer(900), true);
      assert.equal(resizeContainer(900), true);
      assert.equal(resizeContainer(1250), false);
    } finally {
      if (original === undefined) {
        Reflect.deleteProperty(globalThis, "ResizeObserver");
      } else {
        Object.defineProperty(globalThis, "ResizeObserver", original);
      }
      view.unmount();
    }
  });

  await it("starts with the wide layout on the server", () => {
    const captured: boolean[] = [];
    DomTestController.renderSsr(
      createElement(useNarrowProbe, {
        elementRef: createRef<unknown>(),
        onCapture: (next: boolean) => {
          captured.push(next);
        },
      }),
    );
    assert.deepEqual(captured, [false]);
  });
});
