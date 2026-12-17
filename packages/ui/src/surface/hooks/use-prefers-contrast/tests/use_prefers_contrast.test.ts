import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

import { DomTestController } from "@voloux/test-utils";

import { usePrefersContrast } from "../../../../../dist/surface/hooks/use-prefers-contrast/index.web.js";

import type { ReactElement } from "react";

function useContrastReader(): ReactElement {
  const prefersMore = usePrefersContrast();
  return createElement("span", { "data-testid": "contrast-state" }, String(prefersMore));
}

function useSsrContrastReader(): ReactElement {
  return createElement("span", null, String(usePrefersContrast()));
}

await describe("usePrefersContrast", async () => {
  await it("tracks (prefers-contrast: more) media query state and change events", () => {
    const env = DomTestController.createDomEnv();
    let matchesMore = true;
    const listeners = new Set<() => void>();

    Object.defineProperty(globalThis, "matchMedia", {
      configurable: true,
      writable: true,
      value: (query: string): Record<string, unknown> => ({
        matches: query === "(prefers-contrast: more)" ? matchesMore : false,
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
        root.render(createElement(useContrastReader));
      });
      const el = container.querySelector('[data-testid="contrast-state"]');
      assert.ok(el !== null);
      assert.equal(el.textContent, "true");

      act(() => {
        matchesMore = false;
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
    const html = DomTestController.renderSsr(createElement(useSsrContrastReader));
    assert.ok(html.includes("false"));
  });
});
