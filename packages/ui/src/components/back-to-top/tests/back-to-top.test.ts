import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { BackToTop } from "../../../../dist/components/back-to-top/index.js";

await describe("BackToTop", async () => {
  await it("renders floating button with optional progress ring and fires onPress", () => {
    let pressed = 0;

    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(BackToTop, {
          visible: true,
          progress: 0.65,
          testId: "btt",
          onPress: () => {
            pressed += 1;
          },
        }),
      ),
    );

    try {
      const button = view.getByTestId("btt");
      assert.equal(button.getAttribute("aria-label"), "Back to top");
      const progressSvg = view.getByTestId("btt-progress");
      assert.equal(progressSvg.tagName.toLowerCase(), "svg");

      act(() => {
        button.click();
      });
      assert.equal(pressed, 1);
    } finally {
      view.unmount();
    }
  });

  await it("returns null when visible is false and supports SSR", () => {
    const hiddenHtml = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(BackToTop, { visible: false }),
      ),
    );
    assert.equal(hiddenHtml.includes("<button"), false);

    const visibleHtml = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(BackToTop, { visible: true, progress: 1, ariaLabel: "Scroll to top" }),
      ),
    );
    assert.ok(visibleHtml.includes('aria-label="Scroll to top"'));
    assert.ok(visibleHtml.includes("<svg"));
  });
});
