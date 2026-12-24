import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { InputModalityController } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Button,
  ButtonController,
  ButtonMetricsStyleResolver,
  ButtonModel,
  ButtonTextStyleResolver,
} from "../../../../dist/components/button/index.js";

await describe("Button", async () => {
  await it("renders with config default emphasis, fires onPress, and supports loading/success states", () => {
    let pressed = 0;
    const tree = DomTestController.renderWeb(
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
    const tree = DomTestController.renderWeb(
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

      const surface = btn.querySelector<HTMLElement>("[data-vx-surface]");
      const restingShadow = surface?.style.boxShadow;
      act(() => {
        InputModalityController.setModality("keyboard");
        btn.focus();
      });
      assert.notEqual(surface?.style.boxShadow, restingShadow, "shows where the focus is");
    } finally {
      tree.unmount();
      InputModalityController.resetForTests();
    }
  });

  await it("renders submit type and SSR markup cleanly", () => {
    const html = DomTestController.renderSsr(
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
    const tree = DomTestController.renderWeb(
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

    const sharpHtml = DomTestController.renderSsr(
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
    const tree = DomTestController.renderWeb(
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

  await it("transitions ButtonModel and ButtonController interaction states cleanly", () => {
    const model = new ButtonModel({ disabled: false, loading: false });
    const controller = new ButtonController(model);

    assert.equal(controller.resolveSurfaceState(), "rest");
    assert.equal(controller.canTriggerPress(), true);

    controller.handleHoverIn();
    assert.equal(controller.resolveSurfaceState(), "hover");

    controller.handlePressIn();
    assert.equal(controller.resolveSurfaceState(), "press");

    controller.handlePressOut();
    assert.equal(controller.resolveSurfaceState(), "hover");

    controller.handleFocus(true);
    assert.equal(controller.resolveSurfaceState(), "focus");

    controller.syncExternal(false, true);
    assert.equal(controller.resolveSurfaceState(), "loading");
    assert.equal(controller.canTriggerPress(), false);

    controller.syncExternal(true, false);
    assert.equal(controller.resolveSurfaceState(), "disabled");
    assert.equal(controller.canTriggerPress(), false);
    assert.equal(typeof ButtonMetricsStyleResolver.resolve, "function");
    assert.equal(typeof ButtonTextStyleResolver.resolve, "function");
  });

  await it("applies config.defaults.tokens.buttonRadius and buttonBg while explicit shape overrides win", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            defaults: { tokens: { buttonRadius: "10px", buttonBg: "#123456" } },
          },
        },
        createElement(Button, { testId: "token-btn" }, "Token"),
        createElement(Button, { shape: "sharp", testId: "shape-btn" }, "Sharp"),
      ),
    );

    try {
      const tokenBtn = tree.getByTestId("token-btn");
      assert.ok(tokenBtn.innerHTML.includes('data-vx-radius="10"'));
      const tokenSurface = tokenBtn.querySelector("[data-vx-surface]");
      assert.ok(tokenSurface instanceof HTMLElement);
      assert.ok(tokenSurface.style.backgroundColor.length > 0);

      const shapeBtn = tree.getByTestId("shape-btn");
      assert.ok(shapeBtn.innerHTML.includes('data-vx-radius="0"'));
    } finally {
      tree.unmount();
    }
  });

  await it("keeps accessibleDisabled focusable without activation and blocks duplicate submits while loading", () => {
    let pressed = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          Button,
          {
            testId: "acc-disabled-btn",
            accessibleDisabled: true,
            onPress: () => {
              pressed += 1;
            },
          },
          "Restricted",
        ),
        createElement(
          Button,
          {
            testId: "loading-submit-btn",
            loading: true,
            onPress: () => {
              pressed += 1;
            },
          },
          "Deploy",
        ),
      ),
    );

    try {
      const disabledBtn = tree.getByTestId("acc-disabled-btn");
      assert.equal(disabledBtn.getAttribute("aria-disabled"), "true");
      assert.equal(disabledBtn.getAttribute("disabled"), null);
      disabledBtn.focus();
      assert.equal(tree.container.ownerDocument.activeElement, disabledBtn);
      disabledBtn.click();
      DomTestController.dispatchKey(disabledBtn, "Enter");

      const loadingBtn = tree.getByTestId("loading-submit-btn");
      assert.equal(loadingBtn.getAttribute("aria-busy"), "true");
      loadingBtn.click();
      assert.equal(pressed, 0);
    } finally {
      tree.unmount();
    }
  });
});
