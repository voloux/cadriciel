import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { ColorPicker } from "../../../../dist/components/color-picker/index.js";

await describe("ColorPicker", async () => {
  await it("selects swatches, steps OKLCH sliders, and computes live contrast", () => {
    const observed: string[] = [];

    const view = renderWeb(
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

    const view = renderWeb(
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
    const html = renderSsr(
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
});
