import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  Accordion,
  ChatComposer,
  Combobox,
  CommandPalette,
  DatePicker,
  DropdownMenu,
  MultiSelect,
  PhoneInput,
  ReactionPicker,
  Select,
  Timeline,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

const REFERENCES = [
  "aria-activedescendant",
  "aria-controls",
  "aria-describedby",
  "aria-labelledby",
  "aria-owns",
];

const CITIES = [
  { id: "new york", label: "New York" },
  { id: "los angeles", label: "Los Angeles" },
];

interface Example {
  readonly element: ReactElement;
  /** What to press, one after another, until everything is open: `test id` or `test id: key`. */
  readonly presses: readonly string[];
  /** The references that name a part after its id. */
  readonly references: readonly string[];
}

const EXAMPLES: Readonly<Record<string, Example>> = {
  Accordion: {
    element: createElement(Accordion, {
      defaultOpenIds: ["new york"],
      items: CITIES.map(({ id, label }) => ({ id, title: label, content: "Text" })),
    }),
    presses: [],
    references: ["aria-controls", "aria-labelledby"],
  },
  ChatComposer: {
    element: createElement(ChatComposer, {
      ariaLabel: "Message",
      defaultValue: "@",
      mentions: CITIES.map((city) => ({ ...city, trigger: "@" as const })),
    }),
    presses: [],
    references: ["aria-activedescendant"],
  },
  Combobox: {
    element: createElement(Combobox, {
      ariaLabel: "City",
      options: CITIES.map(({ id, label }) => ({ value: id, label })),
      testId: "combobox",
    }),
    presses: ["combobox-input: ArrowDown", "combobox-input: ArrowDown"],
    references: ["aria-activedescendant"],
  },
  CommandPalette: {
    element: createElement(CommandPalette, { defaultOpen: true, items: CITIES }),
    presses: [],
    references: ["aria-activedescendant"],
  },
  DatePicker: {
    element: createElement(DatePicker, { ariaLabel: "Start", testId: "date" }),
    presses: ["date-input: ArrowDown"],
    references: [],
  },
  DropdownMenu: {
    element: createElement(DropdownMenu, {
      defaultOpen: true,
      items: [{ id: "more cities", label: "More", children: CITIES }],
      testId: "menu",
      trigger: "Open",
    }),
    presses: ["menu-menu-item-more cities: ArrowRight"],
    references: ["aria-controls"],
  },
  MultiSelect: {
    element: createElement(MultiSelect, {
      ariaLabel: "Cities",
      options: CITIES.map(({ id, label }) => ({ value: id, label })),
      testId: "cities",
    }),
    presses: ["cities-trigger: ArrowDown", "cities-trigger: ArrowDown"],
    references: ["aria-activedescendant"],
  },
  PhoneInput: {
    element: createElement(PhoneInput, {
      ariaLabel: "Phone",
      countries: CITIES.map(({ id, label }) => ({ code: id, name: label, dialCode: "+1" })),
      testId: "phone",
    }),
    presses: ["phone-country-trigger"],
    references: ["aria-activedescendant"],
  },
  ReactionPicker: {
    element: createElement(ReactionPicker, {
      expandable: true,
      reactions: CITIES.map(({ id, label }) => ({ id, label, emoji: "x", count: 0 })),
      testId: "reactions",
    }),
    presses: ["reactions-expand"],
    references: ["aria-activedescendant"],
  },
  Select: {
    element: createElement(Select, {
      ariaLabel: "City",
      options: CITIES.map(({ id, label }) => ({ value: id, label })),
      testId: "city",
    }),
    presses: ["city-trigger: ArrowDown"],
    references: ["aria-activedescendant"],
  },
  Timeline: {
    element: createElement(Timeline, {
      items: CITIES.map(({ id, label }) => ({ id, title: label, details: "Text" })),
      testId: "trip",
    }),
    presses: ["trip-toggle-new york"],
    references: ["aria-controls"],
  },
};

/** Opens everything in the example and checks each id on the page and each reference to one. */
function checkReferences(name: string, { element, presses, references }: Example): void {
  const tree = DomTestController.renderWeb(createElement(VolouxProvider, null, element));
  const { ownerDocument: page } = tree.container;
  try {
    for (const press of presses) {
      const [testId = "", key] = press.split(": ");
      const target = page.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
      assert.ok(target !== null, `"${testId}" is on the page`);
      act(() => {
        target.focus();
        if (key === undefined) {
          target.click();
        }
      });
      if (key !== undefined) {
        DomTestController.dispatchKey(target, key);
      }
    }

    const ids = [...page.querySelectorAll("[id]")].map(({ id }) => id);
    const withSpaces = ids.filter((id) => /\s/u.test(id));
    assert.deepEqual(withSpaces, [], `${name}: ids have no spaces`);
    const used = REFERENCES.flatMap((reference) =>
      [...page.querySelectorAll(`[${reference}]`)].flatMap((source) =>
        (source.getAttribute(reference) ?? "").split(" ").map((id) => ({ reference, id })),
      ),
    );
    const lost = used.filter(({ id }) => page.getElementById(id) === null);
    assert.deepEqual(lost, [], `${name}: references lead to parts of the page`);
    const named = new Set(
      used.flatMap(({ id, reference }) => (id.includes("%20") ? [reference] : [])),
    );
    assert.deepEqual([...named], references, `${name}: these name an item`);
  } finally {
    tree.unmount();
  }
}

await describe("references by id", async () => {
  await it("hold whatever an app calls its items", () => {
    for (const [name, example] of Object.entries(EXAMPLES)) {
      checkReferences(name, example);
    }
  });
});
