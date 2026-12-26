import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useState } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";
import { ColorSpaceController } from "@voloux/ui/tokens";

import {
  ColorPicker,
  ColorPickerController,
  ColorPickerModel,
  hueTrack,
  isValidHexColor,
} from "../../../../dist/components/color-picker/index.js";

import type { ReactElement } from "react";

import type { RenderedWebTree } from "@voloux/test-utils";

const BLUE = "#2563eb";

type OnChange = (hex: string) => void;

/** An app that keeps the color itself. */
function useOwnedPicker(props: { readonly onChange: OnChange }): ReactElement {
  const [value, setValue] = useState(BLUE);
  return createElement(ColorPicker, {
    value,
    testId: "picker",
    onChange: (hex: string) => {
      props.onChange(hex);
      setValue(hex);
    },
  });
}

function readBadge(contrastBackground: string): string {
  return DomTestController.renderSsr(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated" } },
      createElement(ColorPicker, { value: "#111827", contrastBackground, id: "badge" }),
    ),
  );
}

function renderPicker(element: ReactElement): RenderedWebTree {
  return DomTestController.renderWeb(createElement(VolouxProvider, null, element));
}

function pressKeys(view: RenderedWebTree, part: string, keys: readonly string[]): void {
  const slider = view.getByTestId(`picker-${part}`);
  for (const key of keys) {
    act(() => {
      slider.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    });
  }
}

/** What the text box shows for a `value`. */
function readShownColor(value: string): string {
  const view = renderPicker(
    createElement(ColorPicker, { defaultValue: "#111827", testId: "picker", value }),
  );
  try {
    const input = view.getByTestId("picker-hex-input");
    assert.ok(input instanceof HTMLInputElement);
    return input.value;
  } finally {
    view.unmount();
  }
}

function hueOf(hex: string | undefined): number {
  return ColorSpaceController.parseToOklch(hex ?? "#000000").h;
}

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

/** What a picker reports for a typed text that is left with Tab, and what its text box shows then. */
function typeInto(showAlpha: boolean, text: string): readonly string[] {
  const seen: string[] = [];
  const view = renderPicker(
    createElement(ColorPicker, {
      defaultValue: "#111827",
      showAlpha,
      testId: "picker",
      onChange: (hex: string) => {
        seen.push(hex);
      },
    }),
  );
  try {
    const input = view.getByTestId("picker-hex-input");
    assert.ok(input instanceof HTMLInputElement);
    act(() => {
      input.focus();
    });
    setInputValue(input, text);
    act(() => {
      input.blur();
    });
    return [...seen, input.value];
  } finally {
    view.unmount();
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
      // Room for the longest label keeps the plane below in place while the color changes.
      const reserved = badge.querySelector('[aria-hidden="true"]');
      assert.equal(reserved?.textContent, ColorPickerController.WIDEST_CONTRAST_LABEL);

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

  await it("keeps the hue while the color passes grey, black, and white", () => {
    const ways: ReadonlyArray<readonly [part: string, keys: readonly string[]]> = [
      ["chroma", ["Home", ...Array.from({ length: 15 }, () => "ArrowRight")]],
      ["lightness", ["End", ...Array.from({ length: 23 }, () => "ArrowLeft")]],
      ["lightness", ["Home", ...Array.from({ length: 27 }, () => "ArrowRight")]],
      ["plane", ["Home", "End"]],
    ];
    const changed: string[] = [];
    for (const [part, keys] of ways) {
      for (const isOwned of [false, true]) {
        const seen: string[] = [];
        const onChange: OnChange = (hex) => {
          seen.push(hex);
        };
        const view = renderPicker(
          isOwned
            ? createElement(useOwnedPicker, { onChange })
            : createElement(ColorPicker, { defaultValue: BLUE, testId: "picker", onChange }),
        );
        try {
          pressKeys(view, part, keys);
          const turn = Math.abs(hueOf(seen.at(-1)) - hueOf(BLUE));
          if (turn > 4) {
            changed.push(`${part}${isOwned ? ", owned" : ""}: ${seen.join(" ")}`);
          }
        } finally {
          view.unmount();
        }
      }
    }
    assert.deepEqual(changed, []);
  });

  await it("turns the hue of a grey without reporting a color, and uses it afterwards", () => {
    const seen: string[] = [];
    const view = renderPicker(
      createElement(ColorPicker, {
        defaultValue: "#808080",
        testId: "picker",
        onChange: (hex: string) => {
          seen.push(hex);
        },
      }),
    );
    try {
      pressKeys(
        view,
        "hue",
        Array.from({ length: 29 }, () => "ArrowRight"),
      );
      assert.equal(view.getByTestId("picker-hue").getAttribute("aria-valuenow"), "145");
      assert.deepEqual(seen, []);

      pressKeys(view, "plane", ["End"]);
      assert.equal(seen.length, 1);
      assert.ok(Math.abs(hueOf(seen[0]) - 145) < 12, `The plane made ${String(seen[0])}`);
    } finally {
      view.unmount();
    }
  });

  await it("reports a color only when it differs from the one before", () => {
    const seen: string[] = [];
    const view = renderPicker(
      createElement(ColorPicker, {
        defaultValue: BLUE,
        swatches: [BLUE, "#ef4444"],
        testId: "picker",
        onChange: (hex: string) => {
          seen.push(hex);
        },
      }),
    );
    try {
      for (const swatch of ["2563eb", "ef4444", "ef4444"]) {
        act(() => {
          view.getByTestId(`picker-swatch-${swatch}`).click();
        });
      }
      assert.deepEqual(seen, ["#ef4444"]);
    } finally {
      view.unmount();
    }
  });

  await it("marks the swatch of the color, also when it is written in another way", () => {
    const seen: string[] = [];
    const swatches = ["#F00", "rgb(0, 255, 0)", "#0000ff", "no color"];
    const view = renderPicker(
      createElement(ColorPicker, {
        defaultValue: "#ff0000",
        swatches,
        testId: "picker",
        onChange: (hex: string) => {
          seen.push(hex);
        },
      }),
    );
    const readMarked = (): ReadonlyArray<string | undefined> =>
      view
        .queryAll('[data-testid^="picker-swatch-"]')
        .flatMap((swatch, index) =>
          swatch.getAttribute("aria-pressed") === "true" ? [swatches[index]] : [],
        );
    try {
      assert.deepEqual(readMarked(), ["#F00"]);
      for (const swatch of swatches) {
        act(() => {
          view.getByTestId(`picker-swatch-${swatch.replace("#", "")}`).click();
        });
        assert.deepEqual(readMarked(), [swatch === "no color" ? "#0000ff" : swatch]);
      }
      assert.deepEqual(seen, ["#00ff00", "#0000ff"]);
    } finally {
      view.unmount();
    }
  });

  await it("reads a value in any notation, and shows the default color for an empty one", () => {
    assert.equal(readShownColor("#25E"), "#2255ee");
    assert.equal(readShownColor("2563EB"), BLUE);
    assert.equal(readShownColor("#2563ebff"), BLUE);
    assert.equal(readShownColor("rgb(37, 99, 235)"), BLUE);
    assert.equal(readShownColor(""), "#111827");
    assert.equal(readShownColor("no color"), "#111827");
  });

  await it("takes a typed color without its number sign", () => {
    const seen: string[] = [];
    const view = renderPicker(
      createElement(ColorPicker, {
        defaultValue: "#111827",
        testId: "picker",
        onChange: (hex: string) => {
          seen.push(hex);
        },
      }),
    );
    try {
      setInputValue(view.getByTestId("picker-hex-input"), "2563eb");
      assert.deepEqual(seen, [BLUE]);
    } finally {
      view.unmount();
    }
  });

  await it("takes the alpha of a typed color only with an alpha slider", () => {
    assert.deepEqual(typeInto(false, "#f008"), ["#ff0000", "#ff0000"]);
    assert.deepEqual(typeInto(false, "#ff000088"), ["#ff0000", "#ff0000"]);
    assert.deepEqual(typeInto(true, "#f008"), ["#ff000088", "#ff000088"]);
    assert.deepEqual(typeInto(true, "#ff000088"), ["#ff000088", "#ff000088"]);
  });

  await it("paints each place of the hue slider in the hue that it chooses", () => {
    const colors = hueTrack.match(/#[\da-f]{6}/g) ?? [];
    assert.equal(colors.length, 13);
    for (const [index, color] of colors.entries()) {
      const turn = Math.abs(hueOf(color) - index * 30) % 360;
      assert.ok(Math.min(turn, 360 - turn) < 2, `${color} is not the hue ${String(index * 30)}`);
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

  await it("can be disabled, enabled, and given an alpha slider later", () => {
    const observed: string[] = [];
    const render = (disabled: boolean, showAlpha = false): ReactElement =>
      createElement(
        VolouxProvider,
        null,
        createElement(ColorPicker, {
          defaultValue: BLUE,
          disabled,
          onChange: (hex: string) => {
            observed.push(hex);
          },
          showAlpha,
          testId: "picker",
        }),
      );
    const view = DomTestController.renderWeb(render(true));
    try {
      pressKeys(view, "lightness", ["ArrowRight"]);
      assert.equal(observed.length, 0);
      view.rerender(render(false));
      pressKeys(view, "lightness", ["ArrowRight"]);
      assert.equal(observed.length, 1);
      view.rerender(render(true));
      pressKeys(view, "lightness", ["ArrowRight"]);
      assert.equal(observed.length, 1);
      view.rerender(render(false, true));
      pressKeys(view, "alpha", ["ArrowLeft"]);
      assert.equal(observed.at(-1)?.length, 9, "a color with alpha");
    } finally {
      view.unmount();
    }
  });

  await it("measures the contrast on the page, if its background is no color", () => {
    assert.equal(readBadge("no color"), readBadge(""));
    assert.notEqual(readBadge("no color"), readBadge("#111827"));
  });
});
