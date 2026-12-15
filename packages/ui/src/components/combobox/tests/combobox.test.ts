import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Combobox } from "../../../../dist/components/combobox/index.js";

const SAMPLE_OPTIONS = [
  { value: "react", label: "React" },
  { value: "vue", label: "Vue" },
  { value: "svelte", label: "Svelte" },
];

await describe("Combobox", async () => {
  await it("renders ARIA combobox attributes and selects an option", () => {
    const selected: string[] = [];

    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Combobox, {
          options: SAMPLE_OPTIONS,
          testId: "framework-combo",
          onChange: (value: string) => {
            selected.push(value);
          },
        }),
      ),
    );

    try {
      const input = view.getByTestId("framework-combo-input");
      assert.equal(input.getAttribute("role"), "combobox");
      assert.equal(input.getAttribute("aria-expanded"), "false");

      const toggle = view.getByTestId("framework-combo-toggle");
      act(() => {
        toggle.click();
      });

      assert.equal(input.getAttribute("aria-expanded"), "true");
      const option = view.getByTestId("framework-combo-option-svelte");
      act(() => {
        option.click();
      });

      assert.deepEqual(selected, ["svelte"]);
      assert.equal(input.getAttribute("aria-expanded"), "false");
    } finally {
      view.unmount();
    }
  });

  await it("supports keyboard navigation and Escape dismissal", () => {
    const selected: string[] = [];

    const view = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(Combobox, {
          options: SAMPLE_OPTIONS,
          testId: "kbd-combo",
          onChange: (value: string) => {
            selected.push(value);
          },
        }),
      ),
    );

    try {
      const input = view.getByTestId("kbd-combo-input");

      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      assert.equal(input.getAttribute("aria-expanded"), "true");

      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      });
      assert.deepEqual(selected, ["vue"]);

      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      assert.equal(input.getAttribute("aria-expanded"), "true");

      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      assert.equal(input.getAttribute("aria-expanded"), "false");
    } finally {
      view.unmount();
    }
  });

  await it("renders in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Combobox, {
          options: SAMPLE_OPTIONS,
          defaultValue: "react",
          ariaLabel: "Framework",
        }),
      ),
    );
    assert.ok(html.includes('role="combobox"'));
    assert.ok(html.includes('aria-label="Framework"'));
  });
});
