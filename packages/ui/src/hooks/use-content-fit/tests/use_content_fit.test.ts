import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, createRef } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useContentFit } from "../../../../dist/hooks/use-content-fit/index.js";

import type { RefObject } from "react";

function useFitProbe(props: {
  readonly rowRef: RefObject<unknown>;
  readonly onCapture: (isFitting: boolean) => void;
}): null {
  props.onCapture(useContentFit(props.rowRef));
  return null;
}

/** Adds an entry to a row, `width` pixels wide and `left` pixels from its start. */
function addEntry(row: HTMLElement, left: number, width: number): HTMLElement {
  const entry = document.createElement("div");
  Object.defineProperties(entry, {
    offsetLeft: { configurable: true, value: left },
    offsetWidth: { configurable: true, value: width },
  });
  row.append(entry);
  return entry;
}

await describe("useContentFit", async () => {
  await it("follows the size of the row, and entries that come and go", async () => {
    // The DOM environment brings a ResizeObserver of its own, so it has to exist first.
    const view = DomTestController.renderWeb(createElement("main"));
    const original = Object.getOwnPropertyDescriptor(globalThis, "ResizeObserver");
    let notify: (() => void) | undefined;
    const observed = new Set<unknown>();
    Object.defineProperty(globalThis, "ResizeObserver", {
      configurable: true,
      writable: true,
      value: class {
        constructor(callback: () => void) {
          notify = callback;
        }
        observe(element: unknown): void {
          observed.add(element);
        }
        disconnect(): void {
          observed.clear();
        }
      },
    });

    try {
      const row = document.createElement("div");
      view.container.append(row);
      const first = addEntry(row, 0, 100);
      addEntry(row, 100, 100);
      const setRoom = (width: number): void => {
        Object.defineProperty(row, "clientWidth", { configurable: true, value: width });
        act(() => {
          notify?.();
        });
      };
      setRoom(200);

      const rowRef = createRef<unknown>();
      rowRef.current = row;
      let isFitting = false;
      view.rerender(
        createElement(useFitProbe, {
          rowRef,
          onCapture: (next: boolean) => {
            isFitting = next;
          },
        }),
      );
      const read = (): boolean => isFitting;
      assert.equal(read(), true);

      setRoom(150);
      assert.equal(read(), false);
      // A row that is not displayed has no width, which tells nothing about its entries.
      setRoom(0);
      assert.equal(read(), false);
      // Sizes are rounded, so a pixel does not count.
      setRoom(199);
      assert.equal(read(), true);

      let added: HTMLElement | undefined;
      await act(async () => {
        added = addEntry(row, 200, 100);
        await Promise.resolve();
      });
      assert.equal(read(), false);
      assert.ok(observed.has(added) && observed.has(first));

      await act(async () => {
        added?.remove();
        await Promise.resolve();
      });
      assert.equal(read(), true);
      assert.equal(observed.has(added), false);

      view.unmount();
      assert.equal(observed.size, 0);
    } finally {
      if (original === undefined) {
        Reflect.deleteProperty(globalThis, "ResizeObserver");
      } else {
        Object.defineProperty(globalThis, "ResizeObserver", original);
      }
    }
  });

  await it("does not claim a fit on the server", () => {
    const captured: boolean[] = [];
    DomTestController.renderSsr(
      createElement(useFitProbe, {
        rowRef: createRef<unknown>(),
        onCapture: (next: boolean) => {
          captured.push(next);
        },
      }),
    );
    assert.deepEqual(captured, [false]);
  });
});
