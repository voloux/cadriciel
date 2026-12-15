import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { ButtonGroup } from "../../../../dist/components/button-group/index.js";
import { Button } from "../../../../dist/components/button/index.js";

await describe("ButtonGroup", async () => {
  await it("propagates shared emphasis, tone, and attached radius via context", () => {
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          ButtonGroup,
          {
            ariaLabel: "Text alignment",
            attached: true,
            emphasis: "outline",
            tone: "neutral",
            testId: "align-group",
          },
          createElement(Button, { testId: "btn-left" }, "Left"),
          createElement(Button, { testId: "btn-right" }, "Right"),
        ),
      ),
    );

    try {
      const group = tree.getByTestId("align-group");
      assert.equal(group.getAttribute("role"), "group");
      assert.equal(group.getAttribute("aria-label"), "Text alignment");

      const leftBtn = tree.getByTestId("btn-left");
      assert.ok(leftBtn.innerHTML.includes('data-vx-emphasis="outline"'));
      assert.ok(leftBtn.innerHTML.includes('data-vx-radius="0"'));
    } finally {
      tree.unmount();
    }
  });

  await it("supports vertical orientation in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(
          ButtonGroup,
          { orientation: "vertical", attached: false },
          createElement(Button, {}, "Top"),
          createElement(Button, {}, "Bottom"),
        ),
      ),
    );
    assert.ok(html.includes('role="group"'));
    assert.ok(html.includes("Top"));
    assert.ok(html.includes("Bottom"));
  });
});
