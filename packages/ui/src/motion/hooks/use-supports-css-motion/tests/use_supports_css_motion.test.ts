import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { useSupportsCssMotion } from "../../../../../dist/motion/hooks/use-supports-css-motion/index.js";

await describe("useSupportsCssMotion", async () => {
  await it("returns false in SSR and Happy-DOM, and true for real browser user agents with getAnimations", () => {
    const ssrHtml = DomTestController.renderSsr(
      createElement(() => {
        const supported = useSupportsCssMotion();
        return createElement("span", null, String(supported));
      }),
    );
    assert.ok(ssrHtml.includes(">false<"));

    const capture = { value: false };

    function useCssMotionHarness(): null {
      capture.value = useSupportsCssMotion();
      return null;
    }

    const tree = DomTestController.renderWeb(createElement(useCssMotionHarness));
    const originalUserAgent = navigator.userAgent;
    try {
      // Happy-DOM userAgent is excluded from CSS motion support
      assert.equal(capture.value, false);

      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0.0.0 Safari/537.36",
      });

      tree.rerender(
        createElement("div", { key: "browser-ua" }, createElement(useCssMotionHarness)),
      );
      assert.equal(capture.value, true);
    } finally {
      Object.defineProperty(navigator, "userAgent", {
        configurable: true,
        value: originalUserAgent,
      });
      tree.unmount();
    }
  });
});
