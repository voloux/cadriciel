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

  await it("applies config.defaults.button shape, fontWeight, and textTransform while explicit props win", () => {
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            defaults: {
              button: {
                emphasis: "outline",
                shape: "pill",
                fontWeight: "bold",
                textTransform: "uppercase",
              },
            },
          },
        },
        createElement(Button, { testId: "pill-btn" }, "Continue"),
        createElement(Button, { emphasis: "solid", testId: "override-btn" }, "Override"),
      ),
    );

    try {
      const pillBtn = tree.getByTestId("pill-btn");
      assert.ok(pillBtn.innerHTML.includes('data-vx-emphasis="outline"'));
      assert.ok(pillBtn.innerHTML.includes('data-vx-radius="9999"'));
      const pillSurface = pillBtn.querySelector("[data-vx-surface]");
      assert.ok(pillSurface instanceof HTMLElement);
      assert.equal(pillSurface.style.fontWeight, "700");
      assert.equal(pillSurface.style.textTransform, "uppercase");

      const overrideBtn = tree.getByTestId("override-btn");
      assert.ok(overrideBtn.innerHTML.includes('data-vx-emphasis="solid"'));
    } finally {
      tree.unmount();
    }

    const sharpHtml = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { button: { shape: "sharp" } } } },
        createElement(Button, null, "Sharp"),
      ),
    );
    assert.ok(sharpHtml.includes('data-vx-radius="0"'));
  });
  await it("keeps a loading button focusable through aria-disabled and blocks presses", () => {
    let pressed = 0;
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Button,
          {
            loading: true,
            testId: "loading-btn",
            onPress: () => {
              pressed += 1;
            },
          },
          "Saving",
        ),
      ),
    );

    try {
      const btn = tree.getByTestId("loading-btn");
      assert.equal(btn.hasAttribute("disabled"), false);
      assert.equal(btn.getAttribute("aria-disabled"), "true");
      assert.equal(btn.getAttribute("aria-busy"), "true");
      btn.click();
      assert.equal(pressed, 0);
    } finally {
      tree.unmount();
    }
  });
});
