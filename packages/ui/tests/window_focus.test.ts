import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  ColorPicker,
  Combobox,
  CurrencyInput,
  DataTable,
  DatePicker,
  NumberInput,
  TagInput,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

import type { RenderedWebTree } from "@voloux/test-utils";

interface Example {
  readonly element: ReactElement;
  /** Focused first. With F2 on it, the text field appears. */
  readonly cell?: string;
  readonly field: string;
  /** What somebody has typed so far. */
  readonly typed: string;
  /** What the field makes of it once it is left, or `null` when the field is gone then. */
  readonly settled: string | null;
}

const EXAMPLES: Readonly<Record<string, Example>> = {
  ColorPicker: {
    element: createElement(ColorPicker, { defaultValue: "#336699" }),
    field: "input",
    typed: "#12a",
    settled: "#1122aa",
  },
  Combobox: {
    element: createElement(Combobox, {
      defaultValue: "vue",
      options: [
        { value: "vue", label: "Vue" },
        { value: "react", label: "React" },
      ],
    }),
    field: "input",
    typed: "rea",
    settled: "Vue",
  },
  CurrencyInput: {
    element: createElement(CurrencyInput, { currency: "USD", defaultMinorUnits: 500 }),
    field: "input",
    typed: "12.5",
    settled: "$12.50",
  },
  DataTable: {
    element: createElement(DataTable<{ readonly name: string }>, {
      columns: [{ id: "name", header: "Name", editable: true }],
      getRowId: ({ name }) => name,
      gridNavigation: true,
      rows: [{ name: "Ada" }],
    }),
    cell: '[role="gridcell"]',
    field: '[role="gridcell"] input',
    typed: "Ada L",
    settled: null,
  },
  DatePicker: {
    element: createElement(DatePicker, { defaultValue: "2026-01-15" }),
    field: "input",
    typed: "2026-0",
    settled: "2026-01-15",
  },
  NumberInput: {
    element: createElement(NumberInput, { defaultValue: 5, max: 100 }),
    field: "input",
    typed: "500",
    settled: "100",
  },
  TagInput: {
    element: createElement(TagInput, { defaultTags: ["react"], testId: "tags" }),
    cell: '[data-testid="tags-chip-react"]',
    field: '[data-testid="tags-edit-react"]',
    typed: "reactive",
    settled: null,
  },
};

function find(tree: RenderedWebTree, selector: string): HTMLElement {
  const element = tree.query(selector);
  assert.ok(element !== null, `There is no ${selector}`);
  return element;
}

/** React does not listen to `input` events in the test DOM, so this calls the handler itself. */
function typeText(field: HTMLInputElement, text: string): void {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(field, text);
  const propsKey = Object.keys(field).find((name) => name.startsWith("__reactProps$"));
  const reactProps: unknown = propsKey === undefined ? undefined : Reflect.get(field, propsKey);
  assert.ok(typeof reactProps === "object" && reactProps !== null);
  const onChange: unknown = Reflect.get(reactProps, "onChange");
  assert.ok(typeof onChange === "function");
  act(() => {
    Reflect.apply(onChange, undefined, [{ target: field, currentTarget: field }]);
  });
}

/** The page is told, but the field stays its active element. */
function moveWindowFocus(field: HTMLInputElement, type: "focusin" | "focusout"): void {
  act(() => {
    field.dispatchEvent(new FocusEvent(type, { bubbles: true }));
  });
  assert.ok(field.ownerDocument.activeElement === field);
}

function checkExample({ cell, element, field: selector, settled, typed }: Example): void {
  const tree = DomTestController.renderWeb(createElement(VolouxProvider, null, element));
  try {
    if (cell !== undefined) {
      const node = find(tree, cell);
      act(() => {
        node.focus();
      });
      DomTestController.dispatchKey(node, "F2");
    }
    const field = find(tree, selector);
    assert.ok(field instanceof HTMLInputElement);
    act(() => {
      field.focus();
    });
    typeText(field, typed);

    moveWindowFocus(field, "focusout");
    assert.ok(tree.query(selector) === field, "the field is gone");
    assert.equal(field.value, typed, "the window is left");
    moveWindowFocus(field, "focusin");
    assert.equal(field.value, typed, "the window is back");

    act(() => {
      field.blur();
    });
    const left = tree.query(selector);
    assert.equal(left instanceof HTMLInputElement ? left.value : null, settled);
  } finally {
    tree.unmount();
  }
}

await describe("A window that loses the focus", async () => {
  for (const [name, example] of Object.entries(EXAMPLES)) {
    // oxlint-disable-next-line no-await-in-loop -- one example after another
    await it(`leaves the text as it was typed: ${name}`, () => {
      checkExample(example);
    });
  }
});
