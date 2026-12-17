import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";
import { createRoot } from "react-dom/client";

import { DomTestController } from "@voloux/test-utils";

import { useResolvedDirection } from "../../../../../dist/surface/hooks/use-resolved-direction/index.web.js";

import type { ReactElement } from "react";

function useDirectionHarness(props: { readonly mode: "ltr" | "rtl" | "auto" }): ReactElement {
  const resolved = useResolvedDirection(props.mode);
  return createElement("span", { "data-testid": "resolved-dir" }, resolved);
}

function useSsrDirectionReader(): ReactElement {
  return createElement("span", null, useResolvedDirection("auto"));
}

await describe("useResolvedDirection", async () => {
  await it("honors explicit ltr/rtl and tracks ambient document dir mutations for auto", async () => {
    const env = DomTestController.createDomEnv();
    env.document.documentElement.setAttribute("dir", "rtl");
    const container = env.document.createElement("div");
    env.document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => {
        root.render(createElement(useDirectionHarness, { mode: "auto" }));
      });
      const el = container.querySelector('[data-testid="resolved-dir"]');
      assert.ok(el !== null);
      assert.equal(el.textContent, "rtl");

      act(() => {
        root.render(createElement(useDirectionHarness, { mode: "ltr" }));
      });
      assert.equal(el.textContent, "ltr");

      act(() => {
        root.render(createElement(useDirectionHarness, { mode: "auto" }));
      });
      assert.equal(el.textContent, "rtl");

      await act(async () => {
        env.document.documentElement.setAttribute("dir", "ltr");
        await Promise.resolve();
      });
      assert.equal(el.textContent, "ltr");
    } finally {
      act(() => {
        root.unmount();
      });
      container.remove();
      env.dispose();
    }
  });

  await it("defaults to ltr during SSR when direction is auto", () => {
    const html = DomTestController.renderSsr(createElement(useSsrDirectionReader));
    assert.ok(html.includes("ltr"));
  });
});
