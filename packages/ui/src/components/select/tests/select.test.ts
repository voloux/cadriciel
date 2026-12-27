import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { FormField } from "../../../../dist/components/form-field/index.js";
import { MultiSelect } from "../../../../dist/components/multi-select/index.js";
import { Select, SelectController, SelectModel } from "../../../../dist/components/select/index.js";
import { TextField } from "../../../../dist/components/text-field/index.js";

import type { ReactElement } from "react";

import type { PartialVolouxConfig } from "@voloux/ui/config";

import type { SelectProps } from "../../../../dist/components/select/index.js";

const GROUPED_OPTIONS = [
  {
    label: "Citrus",
    options: [
      { value: "lemon", label: "Lemon" },
      { value: "orange", label: "Orange" },
    ],
  },
  {
    label: "Berries",
    options: [
      { value: "blueberry", label: "Blueberry" },
      { value: "strawberry", label: "Strawberry" },
    ],
  },
];

const NATIVE_LIST: PartialVolouxConfig = {
  preset: "elevated",
  defaults: { select: { nativeProgressive: true } },
};

function fruitSelect(
  props: Partial<SelectProps>,
  config: PartialVolouxConfig = NATIVE_LIST,
): ReactElement {
  return createElement(
    VolouxProvider,
    { config },
    createElement(Select, { options: GROUPED_OPTIONS, testId: "fruit", ...props }),
  );
}

/** The tag of the element that opens the list. */
function triggerTag(props: Partial<SelectProps>, config?: PartialVolouxConfig): string {
  const page = DomTestController.renderWeb(fruitSelect(props, config));
  try {
    return page.getByTestId("fruit-trigger").tagName;
  } finally {
    page.unmount();
  }
}

/** The size of the text `shown` in `element`, as the server renders it. */
function textSizeOf(element: ReactElement, shown: string): string | undefined {
  const html = DomTestController.renderSsr(
    createElement(VolouxProvider, { config: { preset: "elevated" } }, element),
  );
  const tag = html.split("<").find((part) => part.includes(shown)) ?? "";
  return /font-size:(?:max\()?(\d+px)/u.exec(tag)?.[1];
}

await describe("Select", async () => {
  await it("opens listbox, selects an option, and closes on Escape", () => {
    const observed: string[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Select, {
          options: GROUPED_OPTIONS,
          placeholder: "Pick a fruit",
          searchable: true,
          testId: "fruit-select",
          onChange: (next: string) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("fruit-select-trigger");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
      assert.ok(trigger.textContent.includes("Pick a fruit"));

      act(() => {
        trigger.click();
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "true");

      const listbox = tree.getByTestId("fruit-select-listbox");
      assert.equal(listbox.getAttribute("role"), "listbox");
      assert.ok(listbox.textContent.includes("Citrus"));
      assert.ok(listbox.textContent.includes("Berries"));

      const orange = tree.getByTestId("fruit-select-option-orange");
      assert.equal(orange.getAttribute("role"), "option");

      act(() => {
        orange.click();
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
      assert.ok(trigger.textContent.includes("Orange"));
      assert.deepEqual(observed, ["orange"]);

      // Reopen and close via Escape
      act(() => {
        trigger.click();
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      act(() => {
        trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("supports keyboard type-ahead selection", () => {
    const observed: string[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(Select, {
          options: GROUPED_OPTIONS,
          testId: "typeahead-select",
          onChange: (next: string) => {
            observed.push(next);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("typeahead-select-trigger");
      act(() => {
        trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "s", bubbles: true }));
      });
      assert.deepEqual(observed, ["strawberry"]);
      assert.ok(trigger.textContent.includes("Strawberry"));
    } finally {
      tree.unmount();
    }
  });

  await it("announces the highlighted option and closes when focus moves on with Tab", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Select, { options: GROUPED_OPTIONS, testId: "aria-select" }),
      ),
    );

    try {
      const trigger = tree.getByTestId("aria-select-trigger");
      assert.equal(trigger.getAttribute("aria-activedescendant"), null);

      DomTestController.dispatchKey(trigger, "ArrowDown");
      DomTestController.dispatchKey(trigger, "ArrowDown");
      const activeId = trigger.getAttribute("aria-activedescendant");
      const options = tree.queryAll('[role="option"]');
      assert.equal(options[1]?.id, activeId);
      assert.ok(options.every((option) => option.getAttribute("tabindex") === "-1"));

      DomTestController.dispatchKey(trigger, "Tab");
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
    } finally {
      tree.unmount();
    }
  });

  await it("renders selected label in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(Select, { options: GROUPED_OPTIONS, value: "blueberry" }),
      ),
    );
    assert.ok(html.includes('role="combobox"'));
    assert.ok(html.includes("Blueberry"));
  });

  await it("exposes the FormField id on the trigger and returns focus to it after a selection", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          FormField,
          { label: "Fruit", fieldId: "fruit-field" },
          createElement(Select, { options: GROUPED_OPTIONS, testId: "field-select" }),
        ),
      ),
    );

    try {
      const trigger = tree.getByTestId("field-select-trigger");
      assert.equal(trigger.id, "fruit-field");

      act(() => {
        trigger.click();
      });
      const option = tree.getByTestId("field-select-option-blueberry");
      act(() => {
        option.focus();
      });
      act(() => {
        option.click();
      });
      assert.equal(trigger.getAttribute("aria-expanded"), "false");
      assert.equal(document.activeElement, trigger);
    } finally {
      tree.unmount();
    }
  });

  await it("manages filtering and selection via SelectModel and SelectController", () => {
    const observed: string[] = [];
    const model = new SelectModel({ options: GROUPED_OPTIONS, searchable: true });
    const controller = new SelectController(model);
    controller.syncOptions({
      options: GROUPED_OPTIONS,
      controlled: false,
      disabled: false,
      invalid: false,
      searchable: true,
      onChange: (value) => {
        observed.push(value);
      },
    });

    controller.handleSearchChange("berry");
    assert.equal(controller.getState().visibleOptions.length, 2);
    controller.commitSelection("blueberry", false, null);
    assert.equal(controller.getState().selectedValue, "blueberry");
    assert.deepEqual(observed, ["blueberry"]);
  });

  await it("renders native progressive select opt-in in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Select, {
          nativeProgressive: true,
          options: [
            { value: "a", label: "Alpha" },
            { value: "b", label: "Beta" },
          ],
          value: "a",
        }),
      ),
    );
    assert.ok(html.includes('data-vx-native-select="true"'));
  });

  await it("uses the list of the browser everywhere when the configuration says so", () => {
    assert.equal(triggerTag({}), "SELECT");
    assert.equal(triggerTag({}, { preset: "elevated" }), "BUTTON");
    // A prop goes before the configuration, and the browser has no list with a search field.
    assert.equal(triggerTag({ nativeProgressive: false }), "BUTTON");
    assert.equal(triggerTag({ searchable: true }), "BUTTON");
  });

  await it("keeps its own list on React Native, which has no select element", () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: { product: "ReactNative" },
    });
    try {
      const html = DomTestController.renderSsr(fruitSelect({}));
      assert.equal(html.includes("<select"), false);
      assert.ok(html.includes("Select..."));
    } finally {
      if (original === undefined) {
        Reflect.deleteProperty(globalThis, "navigator");
      } else {
        Object.defineProperty(globalThis, "navigator", original);
      }
    }
  });

  await it("shows an empty native select as empty, with an arrow and a reference of its own", () => {
    const picks: string[] = [];
    let host: unknown = null;
    const page = DomTestController.renderWeb(
      fruitSelect({
        onChange: (next) => {
          picks.push(next);
        },
        ref: (node) => {
          host = node;
        },
      }),
    );
    try {
      const select = page.getByTestId("fruit-trigger");
      assert.equal(host, select);
      // Without this text the browser would show the first choice as if it were chosen.
      const first = select.querySelector("option");
      assert.equal(first?.textContent, "Select...");
      assert.equal(first.hasAttribute("hidden"), true);
      assert.equal(Reflect.get(select, "value"), "");
      assert.equal(select.getAttribute("data-vx-select-arrow"), "none");
      assert.equal(page.queryAll("svg").length, 1);
      act(() => {
        Reflect.set(select, "value", "lemon");
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
      assert.deepEqual(picks, ["lemon"]);
    } finally {
      page.unmount();
    }
  });

  await it("shows its text in the size of the other fields", () => {
    const sizes = { sm: "13px", md: "14px", lg: "15px" } as const;
    for (const size of ["sm", "md", "lg"] as const) {
      const field = createElement(TextField, { size, defaultValue: "Lemon" });
      const select = createElement(Select, { size, options: GROUPED_OPTIONS, value: "lemon" });
      assert.equal(textSizeOf(field, 'value="Lemon"'), sizes[size]);
      assert.equal(textSizeOf(select, ">Lemon"), sizes[size]);
    }
    const empty = createElement(MultiSelect, { options: [], placeholder: "Pick fruits" });
    assert.equal(textSizeOf(empty, ">Pick fruits"), "14px");
  });

  await it("chooses with Space, unless Space belongs to the text that is being typed", () => {
    const picks: string[] = [];
    const options = [
      { value: "newark", label: "Newark" },
      { value: "york", label: "New York" },
      { value: "paris", label: "Paris" },
    ];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Select, {
          options,
          testId: "space",
          onChange: (next: string) => {
            picks.push(next);
          },
        }),
      ),
    );

    try {
      const trigger = tree.getByTestId("space-trigger");
      DomTestController.dispatchKey(trigger, " ");
      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      DomTestController.dispatchKey(trigger, "ArrowDown");
      DomTestController.dispatchKey(trigger, "ArrowDown");
      DomTestController.dispatchKey(trigger, " ");
      assert.deepEqual(picks, ["paris"]);
      assert.equal(trigger.getAttribute("aria-expanded"), "false");

      DomTestController.dispatchKey(trigger, "ArrowDown");
      for (const key of ["n", "e", "w", " ", "y"]) {
        DomTestController.dispatchKey(trigger, key);
      }
      assert.equal(trigger.getAttribute("aria-expanded"), "true");
      DomTestController.dispatchKey(trigger, "Enter");
      assert.deepEqual(picks, ["paris", "york"]);
    } finally {
      tree.unmount();
    }
  });

  await it("moves typed text from the button into an open search field", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Select, { options: GROUPED_OPTIONS, searchable: true, testId: "typed" }),
      ),
    );

    try {
      const trigger = tree.getByTestId("typed-trigger");
      act(() => {
        trigger.focus();
      });
      DomTestController.dispatchKey(trigger, "ArrowDown");
      assert.ok(document.activeElement === trigger);
      DomTestController.dispatchKey(trigger, "o");
      assert.ok(document.activeElement === tree.getByTestId("typed-search"));
    } finally {
      tree.unmount();
    }
  });

  await it("keeps its search field in place while the options scroll", () => {
    const tree = DomTestController.renderWeb(fruitSelect({ searchable: true }));
    try {
      act(() => {
        tree.getByTestId("fruit-trigger").click();
      });
      const list = tree.getByTestId("fruit-listbox");
      assert.equal(list.style.overflowY, "auto");
      const search = tree.getByTestId("fruit-search");
      for (let box = search.parentElement; box !== null; box = box.parentElement) {
        assert.notEqual(box.style.overflowY, "auto");
      }
    } finally {
      tree.unmount();
    }
  });
});
