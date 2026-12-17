import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { FormField } from "../../../../dist/components/form-field/index.js";
import {
  TextField,
  TextFieldController,
  TextFieldMetricsStyleResolver,
  TextFieldModel,
} from "../../../../dist/components/text-field/index.js";

await describe("TextField", async () => {
  await it("uses config default input emphasis, supports clearable button, and renders counter", () => {
    let clearedCount = 0;
    let latestValue = "initial";
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { input: { emphasis: "soft" } } } },
        createElement(TextField, {
          defaultValue: "hello",
          label: "Display name",
          labelMode: "floating",
          clearable: true,
          maxLength: 10,
          prefix: "@",
          suffix: ".dev",
          testId: "display-name",
          onChange: (next) => {
            latestValue = next;
          },
          onClear: () => {
            clearedCount += 1;
          },
        }),
      ),
    );

    try {
      const root = tree.getByTestId("display-name-root");
      assert.ok(root.innerHTML.includes('data-vx-emphasis="soft"'));
      assert.ok(root.textContent.includes("Display name"));
      assert.ok(root.textContent.includes("@"));
      assert.ok(root.textContent.includes(".dev"));

      const counter = tree.getByTestId("display-name-counter");
      assert.equal(counter.textContent, "5/10");

      const clearBtn = tree.getByTestId("display-name-clear");
      assert.equal(clearBtn.getAttribute("type"), "button");
      act(() => {
        clearBtn.click();
      });
      assert.equal(clearedCount, 1);
      assert.equal(latestValue, "");
      assert.equal(tree.getByTestId("display-name-counter").textContent, "0/10");
    } finally {
      tree.unmount();
    }
  });

  await it("sets aria-invalid and renders SSR markup cleanly", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(TextField, {
          label: "Email",
          invalid: true,
          defaultValue: "bad",
          maxLength: 3,
        }),
      ),
    );
    assert.ok(html.includes('aria-invalid="true"'));
    assert.ok(html.includes("3/3"));
  });

  await it("honors config.defaults.input.shape for pill and sharp inputs", () => {
    const pillHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { input: { shape: "pill" } } } },
        createElement(TextField, { placeholder: "Search" }),
      ),
    );
    assert.ok(pillHtml.includes('data-vx-radius="9999"'));

    const sharpHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", defaults: { input: { shape: "sharp" } } } },
        createElement(TextField, { placeholder: "Code" }),
      ),
    );
    assert.ok(sharpHtml.includes('data-vx-radius="0"'));
  });

  await it("honors config.defaults.input.borderless at rest while preserving focused and invalid borders", () => {
    const restTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "outlined", defaults: { input: { borderless: true } } } },
        createElement(TextField, { placeholder: "Borderless", testId: "borderless-field" }),
      ),
    );

    try {
      const root = restTree.getByTestId("borderless-field-root");
      const frame = root.querySelector('[data-vx-surface="recessed"]');
      assert.ok(frame instanceof HTMLElement);
      assert.equal(frame.style.borderWidth, "0px");

      const input = restTree.getByTestId("borderless-field");
      act(() => {
        input.focus();
      });
      assert.notEqual(frame.style.borderWidth, "0px");
      assert.ok(frame.style.borderWidth.length > 0);
    } finally {
      restTree.unmount();
    }

    const invalidTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "outlined", defaults: { input: { borderless: true } } } },
        createElement(TextField, {
          placeholder: "Invalid",
          invalid: true,
          testId: "invalid-borderless-field",
        }),
      ),
    );

    try {
      const root = invalidTree.getByTestId("invalid-borderless-field-root");
      const frame = root.querySelector('[data-vx-surface="recessed"]');
      assert.ok(frame instanceof HTMLElement);
      assert.notEqual(frame.style.borderWidth, "0px");
      assert.ok(frame.style.borderWidth.length > 0);
    } finally {
      invalidTree.unmount();
    }
  });

  await it("returns focus to the input after clearing and keeps the FormField describedby ids", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          FormField,
          { label: "Name", hint: "Shown on your profile" },
          createElement(TextField, {
            defaultValue: "Ada",
            clearable: true,
            ariaDescribedBy: "extra-help",
            testId: "merge-field",
          }),
        ),
      ),
    );

    try {
      const input = tree.getByTestId("merge-field");
      const describedBy = input.getAttribute("aria-describedby") ?? "";
      assert.ok(describedBy.startsWith("extra-help "));
      assert.ok(describedBy.endsWith("-hint"));

      const clearBtn = tree.getByTestId("merge-field-clear");
      act(() => {
        clearBtn.focus();
        clearBtn.click();
      });
      assert.equal(tree.container.ownerDocument.activeElement, input);
    } finally {
      tree.unmount();
    }
  });

  await it("honors config.defaults.input.fill surface on outlined inputs while preserving invalid and borderless states", () => {
    const surfaceHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "outlined",
            color: {
              surface: { light: "#FFFFFF" },
              surfaceRecessed: { light: "#EBE2DA" },
              border: { light: "#DED2C8" },
              borderStrong: { light: "#C7B8AC" },
            },
            defaults: { input: { emphasis: "outline", fill: "surface" } },
          },
          scheme: "light",
        },
        createElement(TextField, { placeholder: "Surface fill" }),
      ),
    );
    assert.ok(surfaceHtml.includes("background-color:#ffffff"));
    assert.ok(surfaceHtml.includes("border-color:#c7b8ac"));

    const invalidSurfaceHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "outlined",
            color: {
              semantic: { danger: "#A9432F" },
              surface: { light: "#FFFFFF" },
              border: { light: "#DED2C8" },
              borderStrong: { light: "#C7B8AC" },
              preserveBrandSeed: true,
            },
            defaults: { input: { emphasis: "outline", fill: "surface" } },
          },
          scheme: "light",
        },
        createElement(TextField, { placeholder: "Invalid", invalid: true }),
      ),
    );
    assert.ok(invalidSurfaceHtml.includes("background-color:#ffffff"));
    assert.ok(invalidSurfaceHtml.includes("border-color:#a9432f"));

    const recessedDefaultHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "outlined",
            color: {
              surface: { light: "#FFFFFF" },
              surfaceRecessed: { light: "#EBE2DA" },
              border: { light: "#DED2C8" },
              borderStrong: { light: "#C7B8AC" },
            },
            defaults: { input: { emphasis: "outline" } },
          },
          scheme: "light",
        },
        createElement(TextField, { placeholder: "Recessed fill" }),
      ),
    );
    assert.ok(recessedDefaultHtml.includes("background-color:#ebe2da"));
    assert.ok(recessedDefaultHtml.includes("border-color:#ded2c8"));
  });

  await it("manages value, focus, clear, and counter tone through TextFieldModel and TextFieldController", () => {
    let lastChanged = "";
    let cleared = 0;
    const model = new TextFieldModel("abc", false);
    const controller = new TextFieldController(model);

    controller.syncTextFieldOptions({
      controlled: false,
      onChange: (value) => {
        lastChanged = value;
      },
      onClear: () => {
        cleared += 1;
      },
    });

    assert.equal(controller.getState().value, "abc");
    assert.equal(controller.canClear(true), true);
    assert.equal(controller.deriveSurfaceState(), "rest");

    controller.handleFocus();
    assert.equal(controller.deriveSurfaceState(), "focus");
    assert.equal(controller.isFloated(), true);

    controller.commitValue("abcdef");
    assert.equal(controller.getState().value, "abcdef");
    assert.equal(lastChanged, "abcdef");

    controller.handleClear(null);
    assert.equal(controller.getState().value, "");
    assert.equal(cleared, 1);
    assert.equal(controller.canClear(true), false);

    assert.equal(
      TextFieldController.resolveCounterToneColor(9, 10, "muted", "warn", "danger"),
      "warn",
    );
    assert.equal(
      TextFieldController.resolveCounterToneColor(10, 10, "muted", "warn", "danger"),
      "danger",
    );
    assert.equal(typeof TextFieldMetricsStyleResolver.resolve, "function");
  });

  await it("applies config.defaults.tokens.inputRadius/inputBg and per-instance shape and borderless overrides", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            defaults: { tokens: { inputRadius: "10px", inputBg: "#f1f5f9" } },
          },
        },
        createElement(TextField, { testId: "token-input", placeholder: "Email" }),
        createElement(TextField, {
          testId: "override-input",
          shape: "sharp",
          borderless: true,
          placeholder: "Sharp",
        }),
      ),
    );

    try {
      const tokenInput = tree.getByTestId("token-input");
      const tokenSurface = tokenInput.closest("[data-vx-surface]");
      assert.ok(tokenSurface instanceof HTMLElement);
      assert.equal(tokenSurface.getAttribute("data-vx-radius"), "10");
      assert.ok(tokenSurface.style.backgroundColor.length > 0);

      const overrideInput = tree.getByTestId("override-input");
      const overrideSurface = overrideInput.closest("[data-vx-surface]");
      assert.ok(overrideSurface instanceof HTMLElement);
      assert.equal(overrideSurface.getAttribute("data-vx-radius"), "0");
    } finally {
      tree.unmount();
    }
  });

  await it("counts Unicode grapheme clusters accurately in showCharacterCount", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TextField, { value: "👨‍👩‍👧‍👦a", maxLength: 10, showCharacterCount: true }),
      ),
    );
    assert.ok(html.includes("2/10"));
  });
});
