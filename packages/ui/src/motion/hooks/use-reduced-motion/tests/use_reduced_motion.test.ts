import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useReducedMotion as useElectronReducedMotion } from "../../../../../dist/motion/hooks/use-reduced-motion/index.electron.js";
import { useReducedMotion } from "../../../../../dist/motion/hooks/use-reduced-motion/index.web.js";

await describe("useReducedMotion", async () => {
  await it("returns false in SSR and tracks matchMedia prefers-reduced-motion changes on web", () => {
    const ssrHtml = DomTestController.renderSsr(
      createElement(() => {
        const reduced = useReducedMotion();
        return createElement("span", null, String(reduced));
      }),
    );
    assert.ok(ssrHtml.includes(">false<"));

    const capture = { value: false };
    let matches = false;
    const listeners = new Set<() => void>();

    function useReducedMotionHarness(): null {
      capture.value = useReducedMotion();
      return null;
    }

    const probeTree = DomTestController.renderWeb(createElement("div", null, "boot"));
    const originalMatchMedia = globalThis.matchMedia;
    try {
      Object.defineProperty(globalThis, "matchMedia", {
        configurable: true,
        value: (): Pick<
          MediaQueryList,
          "matches" | "addEventListener" | "removeEventListener"
        > => ({
          get matches(): boolean {
            return matches;
          },
          addEventListener: (_type: string, listener: EventListenerOrEventListenerObject): void => {
            if (typeof listener === "function") {
              listeners.add(() => {
                listener(new Event("change"));
              });
            }
          },
          removeEventListener: (): void => {
            listeners.clear();
          },
        }),
      });

      probeTree.rerender(createElement(useReducedMotionHarness));
      assert.equal(capture.value, false);

      matches = true;
      act(() => {
        for (const listener of listeners) {
          listener();
        }
      });
      assert.equal(capture.value, true);

      matches = false;
      act(() => {
        for (const listener of listeners) {
          listener();
        }
      });
      assert.equal(capture.value, false);
    } finally {
      probeTree.unmount();
      Object.defineProperty(globalThis, "matchMedia", {
        configurable: true,
        value: originalMatchMedia,
      });
    }
    assert.equal(listeners.size, 0);
  });

  await it("delegates to the web reduced-motion hook on electron", () => {
    const html = DomTestController.renderSsr(
      createElement(() => {
        const reduced = useElectronReducedMotion();
        return createElement("span", null, String(reduced));
      }),
    );
    assert.ok(html.includes(">false<"));
  });
});
