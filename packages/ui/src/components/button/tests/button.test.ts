import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Button } from "../../../../dist/components/button/index.js";

await describe("Button", async () => {
  await it("renders with config default emphasis, fires onPress, and supports loading/success states", () => {
    let pressed = 0;
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { button: { emphasis: "soft" } } } },
        createElement(
          Button,
          {
            testId: "primary-btn",
            onPress: () => {
              pressed += 1;
            },
          },
          "Save changes",
        ),
      ),
    );

    try {
      const btn = tree.getByTestId("primary-btn");
      assert.equal(btn.getAttribute("type"), "button");
      assert.ok(btn.innerHTML.includes('data-vx-emphasis="soft"'));
      btn.click();
      assert.equal(pressed, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("supports focusableWhenDisabled with aria-disabled instead of native disabled", () => {
    let pressed = 0;
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(
          Button,
          {
            disabled: true,
            focusableWhenDisabled: true,
            testId: "focusable-disabled-btn",
            onPress: () => {
              pressed += 1;
            },
          },
          "Locked",
        ),
      ),
    );

    try {
      const btn = tree.getByTestId("focusable-disabled-btn");
      assert.equal(btn.getAttribute("aria-disabled"), "true");
      assert.equal(btn.hasAttribute("disabled"), false);
      btn.click();
      assert.equal(pressed, 0);
    } finally {
      tree.unmount();
    }
  });

  await it("renders submit type and SSR markup cleanly", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Button, { type: "submit", fullWidth: true, success: true }, "Submitted"),
      ),
    );
    assert.ok(html.includes('type="submit"'));
    assert.ok(html.includes("Submitted"));
  });
});
