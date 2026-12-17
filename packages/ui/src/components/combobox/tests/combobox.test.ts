import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Combobox,
  ComboboxController,
  ComboboxModel,
} from "../../../../dist/components/combobox/index.js";
import { FormField } from "../../../../dist/components/form-field/index.js";

const SAMPLE_OPTIONS = [
  { value: "react", label: "React" },
  { value: "vue", label: "Vue" },
  { value: "svelte", label: "Svelte" },
];

await describe("Combobox", async () => {
  await it("renders ARIA combobox attributes and selects an option", () => {
    const selected: string[] = [];

    const view = DomTestController.renderWeb(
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

    const view = DomTestController.renderWeb(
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
    const html = DomTestController.renderSsr(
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

  await it("lists every option on reopen, follows the controlled value, and wires the input to FormField", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          FormField,
          { label: "Framework", fieldId: "framework-field" },
          createElement(Combobox, {
            options: SAMPLE_OPTIONS,
            value: "svelte",
            testId: "sync-combo",
          }),
        ),
      ),
    );

    try {
      const input = view.getByTestId("sync-combo-input");
      assert.ok(input instanceof HTMLInputElement);
      assert.equal(input.value, "Svelte");
      assert.equal(input.id, "framework-field");
      assert.equal(input.getAttribute("aria-label"), null);

      act(() => {
        view.getByTestId("sync-combo-toggle").click();
      });
      assert.equal(input.getAttribute("aria-expanded"), "true");
      assert.ok(view.query('[data-testid="sync-combo-option-react"]') !== null);
      assert.ok(view.query('[data-testid="sync-combo-option-vue"]') !== null);

      view.rerender(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated" } },
          createElement(
            FormField,
            { label: "Framework", fieldId: "framework-field" },
            createElement(Combobox, {
              options: SAMPLE_OPTIONS,
              value: "vue",
              testId: "sync-combo",
            }),
          ),
        ),
      );
      assert.equal(input.value, "Vue");
    } finally {
      view.unmount();
    }
  });

  await it("manages fuzzy filtering and creatable rows via ComboboxModel and ComboboxController", () => {
    const created: string[] = [];
    const model = new ComboboxModel({ options: SAMPLE_OPTIONS, creatable: true });
    const controller = new ComboboxController(model);
    controller.syncOptions({
      options: SAMPLE_OPTIONS,
      controlled: false,
      disabled: false,
      invalid: false,
      loading: false,
      creatable: true,
      onCreateOption: (query) => {
        created.push(query);
      },
    });

    controller.handleChangeText("Solid", null);
    assert.equal(controller.getState().showCreateRow, true);
    controller.triggerCreate();
    assert.deepEqual(created, ["Solid"]);
  });

  await it("renders a custom loadingSlot while loading", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Combobox, {
          options: [],
          loading: true,
          testId: "loading-combo",
          loadingSlot: createElement("span", null, "Fetching records..."),
        }),
      ),
    );
    try {
      act(() => {
        tree.getByTestId("loading-combo-toggle").click();
      });
      assert.ok(
        tree.getByTestId("loading-combo-loading").textContent.includes("Fetching records..."),
      );
    } finally {
      tree.unmount();
    }
  });
});
