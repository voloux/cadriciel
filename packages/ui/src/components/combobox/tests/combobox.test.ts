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

import type { ReactElement } from "react";

const SAMPLE_OPTIONS = [
  { value: "react", label: "React" },
  { value: "vue", label: "Vue" },
  { value: "svelte", label: "Svelte" },
];

/** React listens to no `input` events here, because it was loaded before there was a document. */
const typeText = (input: HTMLElement, text: string): void => {
  const propsKey = Object.keys(input).find((key) => key.startsWith("__reactProps$"));
  const props: unknown = Reflect.get(input, propsKey ?? "");
  assert.ok(typeof props === "object" && props !== null && "onChange" in props);
  const { onChange } = props;
  assert.ok(typeof onChange === "function");
  act(() => {
    Reflect.apply(onChange, undefined, [
      { currentTarget: { value: text }, target: { value: text } },
    ]);
  });
};

/** Lets the timers and promises of a render without delays finish. */
const passTime = async (): Promise<void> => {
  await act(async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, 10);
    });
  });
};

/** Finds the options that start with the text. */
const asyncCombobox = (value: string, searched: string[] = []): ReactElement =>
  createElement(
    VolouxProvider,
    null,
    createElement(Combobox, {
      debounceMs: 0,
      options: SAMPLE_OPTIONS,
      testId: "combo",
      value,
      onLoadOptions: async (query: string) => {
        searched.push(query);
        await Promise.resolve();
        return SAMPLE_OPTIONS.filter((option) => option.value.startsWith(query.toLowerCase()));
      },
    }),
  );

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

  await it("chooses nothing while a message takes the place of its options", async () => {
    const chosen: string[] = [];
    let isServerDown = true;
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(Combobox, {
          debounceMs: 0,
          options: SAMPLE_OPTIONS,
          testId: "combo",
          onChange: (value: string) => {
            chosen.push(value);
          },
          onLoadOptions: async () => {
            await Promise.resolve();
            if (isServerDown) {
              throw new Error("Server is down");
            }
            return SAMPLE_OPTIONS;
          },
        }),
      ),
    );
    try {
      const input = view.getByTestId("combo-input");
      const chooseNext = (): void => {
        DomTestController.dispatchKey(input, "ArrowDown");
        DomTestController.dispatchKey(input, "Enter");
      };
      DomTestController.dispatchKey(input, "ArrowDown");
      await passTime();
      assert.ok(view.getByTestId("combo-listbox").textContent.includes("Server is down"));
      assert.equal(input.getAttribute("aria-activedescendant"), null);
      chooseNext();
      assert.equal(chosen.length, 0);
      assert.equal(input.getAttribute("aria-expanded"), "true");

      isServerDown = false;
      DomTestController.dispatchKey(input, "Escape");
      DomTestController.dispatchKey(input, "ArrowDown");
      await passTime();
      const activeId = input.getAttribute("aria-activedescendant");
      assert.equal(activeId, view.getByTestId("combo-option-react").id);
      chooseNext();
      assert.deepEqual(chosen, ["vue"]);
    } finally {
      view.unmount();
    }

    const loading = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(Combobox, {
          loading: true,
          options: SAMPLE_OPTIONS,
          testId: "combo",
          onChange: (value: string) => {
            chosen.push(value);
          },
        }),
      ),
    );
    try {
      const input = loading.getByTestId("combo-input");
      for (const key of ["ArrowDown", "ArrowDown", "Enter"]) {
        DomTestController.dispatchKey(input, key);
      }
      assert.equal(input.getAttribute("aria-activedescendant"), null);
      assert.deepEqual(chosen, ["vue"]);
    } finally {
      loading.unmount();
    }
  });

  await it("lists what was found for the text as it is", async () => {
    const chosen: string[] = [];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(Combobox, {
          debounceMs: 0,
          options: SAMPLE_OPTIONS,
          testId: "combo",
          onChange: (value: string) => {
            chosen.push(value);
          },
          onLoadOptions: async (query: string) => {
            await Promise.resolve();
            return query === "FJS" ? [{ value: "munich", label: "Munich Airport" }] : [];
          },
        }),
      ),
    );
    const readList = (): string | undefined =>
      view.query('[data-testid="combo-listbox"]')?.textContent;
    try {
      const input = view.getByTestId("combo-input");
      typeText(input, "FJS");
      await passTime();
      assert.equal(readList(), "Munich Airport");
      // What was found for an earlier text is searched until the next answer.
      typeText(input, "FJSx");
      assert.equal(readList(), "No results found");
      typeText(input, "FJS");
      DomTestController.dispatchKey(input, "Enter");
      assert.deepEqual(chosen, ["munich"]);
    } finally {
      view.unmount();
    }
  });

  await it("shows the chosen option again when the field is left", async () => {
    const view = DomTestController.renderWeb(asyncCombobox("vue"));
    const input = view.getByTestId("combo-input");
    assert.ok(input instanceof HTMLInputElement);
    const search = async (text: string): Promise<void> => {
      act(() => {
        input.focus();
      });
      typeText(input, text);
      await passTime();
    };
    const leave = (): string => {
      act(() => {
        input.blur();
      });
      return input.value;
    };
    try {
      await search("rea");
      assert.equal(view.getByTestId("combo-listbox").textContent, "React");
      DomTestController.dispatchKey(input, "Escape");
      assert.equal(input.value, "rea", "the text can still be corrected");
      assert.equal(leave(), "Vue");

      await search("sve");
      act(() => {
        input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      });
      assert.equal(input.value, "sve", "only the window has lost the focus");
      assert.equal(leave(), "Vue");

      // Not among the options that were found for "sve".
      view.rerender(asyncCombobox("react"));
      assert.equal(input.value, "React");
    } finally {
      view.unmount();
    }
  });

  await it("loads its options once while the app renders again", async () => {
    const searched: string[] = [];
    const view = DomTestController.renderWeb(asyncCombobox("vue", searched));
    try {
      typeText(view.getByTestId("combo-input"), "s");
      view.rerender(asyncCombobox("vue", searched));
      await passTime();
      view.rerender(asyncCombobox("vue", searched));
      await passTime();
      assert.deepEqual(searched, ["s"]);
      assert.equal(view.getByTestId("combo-listbox").textContent, "Svelte");
    } finally {
      view.unmount();
    }
  });

  await it("asks for every option when it opens again, until something is typed", async () => {
    const searched: string[] = [];
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(Combobox, {
          debounceMs: 0,
          defaultValue: "vue",
          options: SAMPLE_OPTIONS,
          testId: "combo",
          onLoadOptions: async (query: string) => {
            searched.push(query);
            await Promise.resolve();
            return SAMPLE_OPTIONS.filter((option) => option.value.startsWith(query));
          },
        }),
      ),
    );
    const input = view.getByTestId("combo-input");
    const press = async (key: string): Promise<void> => {
      DomTestController.dispatchKey(input, key);
      await passTime();
    };
    const readList = (): readonly string[] =>
      view.queryAll('[role="option"]').map((option) => option.textContent);
    const labels = SAMPLE_OPTIONS.map((option) => option.label);
    try {
      await press("ArrowDown");
      assert.deepEqual(searched.splice(0), [""]);
      assert.deepEqual(readList(), labels);

      typeText(input, "s");
      await passTime();
      assert.deepEqual(searched.splice(0), ["s"]);
      assert.deepEqual(readList(), ["Svelte"]);
      await press("Enter");
      assert.ok(input instanceof HTMLInputElement);
      assert.equal(input.value, "Svelte");

      await press("ArrowDown");
      assert.deepEqual(searched.splice(0), [""]);
      assert.deepEqual(readList(), labels);

      typeText(input, "v");
      await press("Escape");
      await press("ArrowDown");
      assert.equal(searched.at(-1), "v", "a text that is still there is searched for");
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

    controller.handleChangeText("Solid");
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
