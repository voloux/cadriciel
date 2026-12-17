import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  ColorPicker,
  ColorPickerController,
  ColorPickerModel,
  isValidHexColor,
} from "../../../../dist/components/color-picker/index.js";

function setInputValue(element: HTMLElement, nextValue: string): void {
  if (!(element instanceof HTMLInputElement)) {
    throw new TypeError("Expected HTMLInputElement");
  }
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(element, nextValue);
  const propsKey = Object.keys(element).find((key) => key.startsWith("__reactProps$"));
  if (propsKey === undefined) {
    throw new Error("React props not found on element");
  }
  const reactProps: unknown = Reflect.get(element, propsKey);
  if (typeof reactProps === "object" && reactProps !== null && "onChange" in reactProps) {
    const handler: unknown = Reflect.get(reactProps, "onChange");
    if (typeof handler === "function") {
      act(() => {
        Reflect.apply(handler, undefined, [{ target: element, currentTarget: element }]);
      });
    }
  }
}

await describe("ColorPicker", async () => {
  await it("selects swatches, steps OKLCH sliders, and computes live contrast", () => {
    const observed: string[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ColorPicker, {
          defaultValue: "#111827",
          contrastBackground: "#ffffff",
          swatches: ["#111827", "#ef4444", "#22c55e"],
          testId: "accent-picker",
          onChange: (hex: string) => {
            observed.push(hex);
          },
        }),
      ),
    );

    try {
      const badge = view.getByTestId("accent-picker-contrast-badge");
      assert.ok(badge.textContent.includes("AAA"));
      assert.ok(badge.textContent.includes("Lc"));

      const redSwatch = view.getByTestId("accent-picker-swatch-ef4444");
      act(() => {
        redSwatch.click();
      });

      assert.equal(observed[0], "#ef4444");

      const hueSlider = view.getByTestId("accent-picker-hue");
      act(() => {
        hueSlider.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      });
      assert.equal(observed.length, 2);
    } finally {
      view.unmount();
    }
  });

  await it("supports Copy Hex, showAlpha 8-digit hex slider, 2D plane keys, and ContrastGuard config", async () => {
    const observed: string[] = [];
    const copiedValues: string[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", color: { contrast: "high" } } },
        createElement(ColorPicker, {
          defaultValue: "#e5e7eb",
          contrastBackground: "#ffffff",
          showAlpha: true,
          testId: "alpha-picker",
          onChange: (hex: string) => {
            observed.push(hex);
          },
        }),
      ),
    );

    const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, "clipboard");

    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string): Promise<void> => {
          copiedValues.push(text);
          await Promise.resolve();
        },
      },
    });

    try {
      const badge = view.getByTestId("alpha-picker-contrast-badge");
      assert.ok(badge.textContent.includes("Fail"));

      const copyBtn = view.getByTestId("alpha-picker-copy");
      await act(async () => {
        copyBtn.click();
        await Promise.resolve();
        await Promise.resolve();
      });
      assert.deepEqual(copiedValues, ["#e5e7eb"]);
      assert.equal(copyBtn.getAttribute("aria-label"), "Hex color copied");

      const alphaSlider = view.getByTestId("alpha-picker-alpha");
      assert.equal(alphaSlider.getAttribute("role"), "slider");
      assert.equal(alphaSlider.getAttribute("aria-valuenow"), "100");
      act(() => {
        alphaSlider.dispatchEvent(
          new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }),
        );
      });
      assert.equal(observed.length, 1);
      assert.equal(observed[0]?.length, 9);

      const plane = view.getByTestId("alpha-picker-plane");
      assert.equal(plane.getAttribute("tabindex"), "0");
      act(() => {
        plane.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      assert.equal(observed.length, 2);
    } finally {
      view.unmount();
      if (originalClipboardDescriptor !== undefined) {
        Object.defineProperty(navigator, "clipboard", originalClipboardDescriptor);
      }
    }
  });

  await it("renders contrast badge and sliders in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(ColorPicker, { value: "#111827", contrastBackground: "#ffffff" }),
      ),
    );
    assert.ok(html.includes('aria-label="Hue"'));
    assert.ok(html.includes('aria-label="Lightness"'));
    assert.ok(html.includes('aria-label="Chroma"'));
    assert.ok(html.includes("AAA"));
  });

  await it("lets a full hex value be typed without committing the short form first", () => {
    const observed: string[] = [];

    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(ColorPicker, {
          defaultValue: "#111827",
          testId: "typed-picker",
          onChange: (hex: string) => {
            observed.push(hex);
          },
        }),
      ),
    );

    try {
      const hexInput = view.getByTestId("typed-picker-hex-input");
      assert.ok(hexInput instanceof HTMLInputElement);
      act(() => {
        hexInput.focus();
      });

      // "#1a2" is a valid short hex but also a prefix of the value being typed.
      setInputValue(hexInput, "#1a2");
      assert.deepEqual(observed, []);
      assert.equal(hexInput.value, "#1a2");

      setInputValue(hexInput, "#1a2b3c");
      assert.equal(observed.length, 1);
      assert.equal(hexInput.value, "#1a2b3c");

      // Leaving the field must not commit the same value a second time.
      act(() => {
        hexInput.blur();
      });
      assert.equal(observed.length, 1);
    } finally {
      view.unmount();
    }
  });

  await it("manages hex/OKLCH conversion and contrast via ColorPickerModel and ColorPickerController", () => {
    const observed: string[] = [];
    const model = new ColorPickerModel({ initialHex: "#111827", contrastBackground: "#ffffff" });
    const controller = new ColorPickerController(model);
    controller.syncOptions({
      controlled: false,
      fallbackHex: "#111827",
      showAlpha: false,
      disabled: false,
      contrastBackground: "#ffffff",
      contrastMode: "standard",
      onChange: (hex) => {
        observed.push(hex);
      },
    });

    assert.equal(controller.getState().contrastRating, "AAA");
    controller.commitHex("#ef4444");
    assert.equal(controller.getState().currentHex, "#ef4444");
    assert.deepEqual(observed, ["#ef4444"]);
    assert.equal(isValidHexColor("#ef4444"), true);
  });
});
