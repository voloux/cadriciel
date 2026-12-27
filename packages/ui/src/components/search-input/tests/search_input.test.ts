import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  SearchInput,
  SearchInputController,
  SearchInputModel,
} from "../../../../dist/components/search-input/index.js";

/** React does not listen to `input` events in the test DOM, so this calls the handler itself. */
function typeText(field: HTMLElement, value: string): void {
  const propsKey = Object.keys(field).find((name) => name.startsWith("__reactProps$"));
  const reactProps: unknown = propsKey === undefined ? undefined : Reflect.get(field, propsKey);
  assert.ok(typeof reactProps === "object" && reactProps !== null);
  const onChange: unknown = Reflect.get(reactProps, "onChange");
  assert.ok(typeof onChange === "function");
  act(() => {
    Reflect.apply(onChange, undefined, [{ target: { value }, currentTarget: { value } }]);
  });
}

/** What Escape leaves in a field, and whether it is left to a dialog around the field. */
function pressEscape(
  field: HTMLElement,
): readonly [text: string, isListOpen: boolean, isUsed: boolean] {
  const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  act(() => {
    field.dispatchEvent(event);
  });
  return [
    field instanceof HTMLInputElement ? field.value : "",
    field.getAttribute("aria-expanded") === "true",
    event.defaultPrevented,
  ];
}

await describe("SearchInput", async () => {
  await it("shows shortcut badge when empty, supports keyboard selection of recentQueries, and clears", () => {
    let searched = "";
    let cleared = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SearchInput, {
          recentQueries: ["design tokens", "surface frame", "button"],
          testId: "global-search",
          onSearch: (q) => {
            searched = q;
          },
          onClear: () => {
            cleared += 1;
          },
        }),
      ),
    );

    try {
      const shortcut = tree.getByTestId("global-search-shortcut");
      assert.equal(shortcut.textContent, "/");

      const input = tree.getByTestId("global-search");
      assert.equal(input.getAttribute("role"), "combobox");

      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
      });
      assert.equal(input.getAttribute("aria-expanded"), "true");

      act(() => {
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      });
      assert.equal(searched, "surface frame");

      const clearBtn = tree.getByTestId("global-search-clear");
      act(() => {
        clearBtn.click();
      });
      assert.equal(cleared, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("renders cleanly on SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SearchInput, { placeholder: "Find components" }),
      ),
    );
    assert.ok(html.includes('placeholder="Find components"'));
    assert.ok(html.includes('role="combobox"'));
  });

  await it("keeps focus in the field after clearing and ignores Enter during IME composition", () => {
    const searched: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(SearchInput, {
          defaultValue: "tokens",
          testId: "focus-search",
          onSearch: (query) => {
            searched.push(query);
          },
        }),
      ),
    );

    try {
      const input = tree.getByTestId("focus-search");
      act(() => {
        input.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true, isComposing: true }),
        );
      });
      assert.deepEqual(searched, []);

      const clearBtn = tree.getByTestId("focus-search-clear");
      act(() => {
        clearBtn.focus();
        clearBtn.click();
      });
      assert.equal(tree.container.ownerDocument.activeElement, input);
    } finally {
      tree.unmount();
    }
  });

  await it("closes its list with Escape, then clears the text, and then leaves the key to a dialog", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(SearchInput, { recentQueries: ["tokens", "button"], testId: "recent" }),
        createElement(SearchInput, { testId: "plain" }),
      ),
    );
    try {
      const recent = tree.getByTestId("recent");
      act(() => {
        recent.focus();
      });
      typeText(recent, "tok");
      assert.equal(recent.getAttribute("aria-expanded"), "true");
      assert.deepEqual(pressEscape(recent), ["tok", false, true]);
      assert.deepEqual(pressEscape(recent), ["", false, true]);
      assert.deepEqual(pressEscape(recent), ["", false, false]);

      typeText(recent, "zzz");
      assert.equal(recent.getAttribute("aria-expanded"), "false", "nothing matches");
      assert.deepEqual(pressEscape(recent), ["", false, true]);
      assert.deepEqual(pressEscape(recent), ["", false, false]);

      const plain = tree.getByTestId("plain");
      act(() => {
        plain.focus();
      });
      typeText(plain, "tok");
      assert.deepEqual(pressEscape(plain), ["", false, true]);
      assert.deepEqual(pressEscape(plain), ["", false, false]);
    } finally {
      tree.unmount();
    }
  });

  await it("filters recent queries and manages selection via SearchInputModel and SearchInputController", () => {
    const model = new SearchInputModel("", false);
    const controller = new SearchInputController(model);
    let lastSearch = "";
    controller.syncOptions({
      controlled: false,
      disabled: false,
      invalid: false,
      onSearch: (q) => {
        lastSearch = q;
      },
    });
    assert.deepEqual(SearchInputController.filterSuggestions(["alpha", "beta", "alpha"], "a"), [
      "alpha",
      "beta",
    ]);
    controller.selectQuery("alpha");
    assert.equal(controller.getState().value, "alpha");
    assert.equal(lastSearch, "alpha");
    controller.handleClear(null);
    assert.equal(controller.getState().value, "");
  });
});
