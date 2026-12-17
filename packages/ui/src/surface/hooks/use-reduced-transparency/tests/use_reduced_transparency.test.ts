import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

import { DomTestController } from "@voloux/test-utils";

import { useReducedTransparency } from "../../../../../dist/surface/hooks/use-reduced-transparency/index.web.js";

import type { ReactElement } from "react";

function useTransparencyReader(): ReactElement {
  const isReduced = useReducedTransparency();
  return createElement("span", { "data-testid": "transparency-state" }, String(isReduced));
}

function useSsrTransparencyReader(): ReactElement {
  return createElement("span", null, String(useReducedTransparency()));
}

await describe("useReducedTransparency", async () => {
  await it("tracks (prefers-reduced-transparency: reduce) media query state and change events", () => {
    const env = DomTestController.createDomEnv();
    let reduced = true;
    const listeners = new Set<() => void>();

    Object.defineProperty(globalThis, "matchMedia", {
      configurable: true,
      writable: true,
      value: (query: string): Record<string, unknown> => ({
        matches: query === "(prefers-reduced-transparency: reduce)" ? reduced : false,
        media: query,
        onchange: null,
        addEventListener: (_type: string, listener: EventListenerOrEventListenerObject): void => {
          if (typeof listener === "function") {
            listeners.add(() => {
              listener(new Event("change"));
            });
          }
        },
        removeEventListener: (): void => undefined,
        addListener: (): void => undefined,
        removeListener: (): void => undefined,
        dispatchEvent: (): boolean => true,
      }),
    });

    const container = env.document.createElement("div");
    env.document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => {
        root.render(createElement(useTransparencyReader));
      });
      const el = container.querySelector('[data-testid="transparency-state"]');
      assert.ok(el !== null);
      assert.equal(el.textContent, "true");

      act(() => {
        reduced = false;
        for (const listener of listeners) {
          listener();
        }
      });
      assert.equal(el.textContent, "false");
    } finally {
      act(() => {
        root.unmount();
      });
      container.remove();
      env.dispose();
    }
  });

  await it("returns false during SSR", () => {
    const html = DomTestController.renderSsr(createElement(useSsrTransparencyReader));
    assert.ok(html.includes("false"));
  });
});
