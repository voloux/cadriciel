import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

import { DomTestController } from "@voloux/test-utils";

import { useSystemScheme } from "../../../../../dist/surface/hooks/use-system-scheme/index.web.js";

import type { ReactElement } from "react";

function useSystemSchemeReader(): ReactElement {
  const scheme = useSystemScheme();
  return createElement("span", { "data-testid": "system-scheme" }, scheme);
}

function useSsrSystemSchemeReader(): ReactElement {
  return createElement("span", null, useSystemScheme());
}

await describe("useSystemScheme", async () => {
  await it("tracks (prefers-color-scheme: dark) media query state and change events", () => {
    const env = DomTestController.createDomEnv();
    let prefersDark = true;
    const listeners = new Set<() => void>();

    Object.defineProperty(globalThis, "matchMedia", {
      configurable: true,
      writable: true,
      value: (query: string): Record<string, unknown> => ({
        matches: query === "(prefers-color-scheme: dark)" ? prefersDark : false,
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
        root.render(createElement(useSystemSchemeReader));
      });
      const el = container.querySelector('[data-testid="system-scheme"]');
      assert.ok(el !== null);
      assert.equal(el.textContent, "dark");

      act(() => {
        prefersDark = false;
        for (const listener of listeners) {
          listener();
        }
      });
      assert.equal(el.textContent, "light");
    } finally {
      act(() => {
        root.unmount();
      });
      container.remove();
      env.dispose();
    }
  });

  await it("returns light during SSR", () => {
    const html = DomTestController.renderSsr(createElement(useSsrSystemSchemeReader));
    assert.ok(html.includes("light"));
  });
});
