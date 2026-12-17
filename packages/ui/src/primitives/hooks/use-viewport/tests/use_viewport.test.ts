import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { ViewportController } from "../../../../../dist/primitives/controllers/viewport_controller.js";
import { useViewport } from "../../../../../dist/primitives/hooks/use-viewport/index.web.js";

import type { ReactElement } from "react";

function useViewportHarness(): ReactElement {
  const viewport = useViewport();
  return createElement(
    Box,
    { testId: "viewport-size" },
    `${String(viewport.width)}x${String(viewport.height)}`,
  );
}

await describe("useViewport", async () => {
  await it("reports window dimensions, updates on resize, and returns server snapshot on SSR", () => {
    const tree = DomTestController.renderWeb(createElement(useViewportHarness));
    try {
      const el = tree.getByTestId("viewport-size");
      const view = document.defaultView;
      assert.ok(view !== null);
      assert.equal(el.textContent, `${String(view.innerWidth)}x${String(view.innerHeight)}`);

      Object.defineProperty(view, "innerWidth", { configurable: true, value: 1440 });
      Object.defineProperty(view, "innerHeight", { configurable: true, value: 900 });
      act(() => {
        view.dispatchEvent(new Event("resize"));
      });
      assert.equal(el.textContent, "1440x900");
    } finally {
      tree.unmount();
    }

    const ssrHtml = DomTestController.renderSsr(createElement(useViewportHarness));
    const serverSnapshot = ViewportController.getServerSnapshot();
    assert.ok(ssrHtml.includes(`${String(serverSnapshot.width)}x${String(serverSnapshot.height)}`));
  });
});
