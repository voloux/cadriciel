import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  AlertDialog,
  Checkbox,
  CheckboxGroup,
  ColorPicker,
  Combobox,
  CommentThread,
  CurrencyInput,
  DataTable,
  DatePicker,
  DateRangePicker,
  DurationPicker,
  FileUpload,
  FilterBar,
  FormField,
  MarkdownInput,
  MultiSelect,
  NumberInput,
  OtpInput,
  Pagination,
  PasswordInput,
  PhoneInput,
  PinPad,
  RadioGroup,
  RangeSlider,
  Rating,
  ReactionPicker,
  RichTextEditor,
  SearchInput,
  SegmentedControl,
  Select,
  SignaturePad,
  Slider,
  Switch,
  TagInput,
  TextArea,
  TextField,
  TimePicker,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

import type { RenderedWebTree } from "@voloux/test-utils";

type Report = (value: unknown) => void;
type Action = (tree: RenderedWebTree) => void;

const OPTIONS = [
  { label: "Alpha", value: "a" },
  { label: "Beta", value: "b" },
];

function part(tree: RenderedWebTree, selector: string): HTMLElement {
  const element = tree.query(selector) ?? globalThis.document.querySelector<HTMLElement>(selector);
  assert.ok(element !== null, `There is no ${selector}`);
  return element;
}

function focus(element: HTMLElement): void {
  act(() => {
    element.focus();
  });
}

function click(selector: string): Action {
  return (tree) => {
    act(() => {
      part(tree, selector).click();
    });
  };
}

/** Clicks what shows this text. */
function choose(text: string): Action {
  return () => {
    const found = [
      ...globalThis.document.querySelectorAll<HTMLElement>("button, [role=option]"),
    ].findLast((element) => element.textContent.trim() === text);
    assert.ok(found !== undefined, `Nothing shows ${text}`);
    act(() => {
      found.click();
    });
  };
}

function press(key: string, selector: string): Action {
  return (tree) => {
    const element = part(tree, selector);
    focus(element);
    DomTestController.dispatchKey(element, key);
  };
}

/** React does not listen to `input` events in the test DOM, so this calls the handler itself. */
function type(text: string, selector = "input, textarea"): Action {
  return (tree) => {
    const element = part(tree, selector);
    focus(element);
    const { constructor } = element;
    const prototype: unknown = Reflect.get(constructor, "prototype");
    assert.ok(typeof prototype === "object" && prototype !== null);
    Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(element, text);
    const propsKey = Object.keys(element).find((name) => name.startsWith("__reactProps$"));
    const reactProps: unknown = propsKey === undefined ? undefined : Reflect.get(element, propsKey);
    assert.ok(typeof reactProps === "object" && reactProps !== null);
    const onChange: unknown = Reflect.get(reactProps, "onChange");
    assert.ok(typeof onChange === "function");
    act(() => {
      Reflect.apply(onChange, undefined, [{ target: element, currentTarget: element }]);
    });
  };
}

/** Whether a field leaves Enter to the browser, which then submits the form around the field. */
function leavesEnter(field: HTMLElement): boolean {
  const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
  focus(field);
  act(() => {
    field.dispatchEvent(event);
  });
  return !event.defaultPrevented;
}

const FIELDS_IN_FORMS: ReadonlyArray<{
  readonly name: string;
  readonly element: ReactElement;
  readonly actions?: readonly Action[];
  readonly field: string;
  readonly isOfForm?: boolean;
}> = [
  {
    name: "TextField",
    element: createElement(TextField, { onSubmit: () => undefined }),
    field: "input",
    isOfForm: true,
  },
  { name: "NumberInput", element: createElement(NumberInput), field: "input", isOfForm: true },
  { name: "PhoneInput", element: createElement(PhoneInput), field: "input", isOfForm: true },
  {
    name: "PhoneInput, search of a country",
    element: createElement(PhoneInput, { testId: "phone" }),
    actions: [
      click('[aria-haspopup="listbox"]'),
      type("nowhere", '[data-testid="phone-country-search"]'),
    ],
    field: '[data-testid="phone-country-search"]',
  },
  {
    name: "ReactionPicker, search",
    element: createElement(ReactionPicker, {
      expandable: true,
      reactions: [{ id: "heart", emoji: "\u2764", label: "Heart", count: 1 }],
      testId: "reactions",
    }),
    actions: [
      click('[data-testid="reactions-expand"]'),
      type("nothing", '[data-testid="reactions-search"]'),
    ],
    field: '[data-testid="reactions-search"]',
  },
  {
    name: "AlertDialog, phrase",
    element: createElement(AlertDialog, {
      confirmPhrase: "delete",
      defaultOpen: true,
      portalDisabled: true,
      title: "Delete it?",
    }),
    field: "input",
  },
  {
    name: "CommentThread, reply without a text",
    element: createElement(CommentThread, {
      comments: [{ id: "1", author: "Ada", body: "Hi", timestamp: "2026-05-01" }],
      onReply: () => undefined,
      testId: "thread",
    }),
    actions: [click('[data-testid="thread-reply-toggle-1"]')],
    field: '[data-testid="thread-reply-input-1"]',
  },
  {
    name: "DataTable, filter",
    element: createElement(DataTable<{ readonly id: string }>, {
      columns: [{ id: "id", header: "Id" }],
      filterable: true,
      getRowId: (row) => row.id,
      rows: [{ id: "1" }],
    }),
    field: 'input[type="search"]',
  },
  ...["filters-search", "filters-value", "filters-value-to"].map((testId) => ({
    name: `FilterBar, ${testId}`,
    element: createElement(FilterBar, {
      activeFilters: [],
      facets: [{ id: "name", label: "Name" }],
      onChange: () => undefined,
      onSearchChange: () => undefined,
      testId: "filters",
    }),
    actions: [click('[data-testid="filters-op-between"]')],
    field: `[data-testid="${testId}"]`,
  })),
  {
    name: "Pagination, page to jump to",
    element: createElement(Pagination, {
      onPageChange: () => undefined,
      page: 1,
      showJumpInput: true,
      totalPages: 9,
    }),
    field: "input",
  },
  {
    name: "RichTextEditor, address of a link",
    element: createElement(RichTextEditor, { defaultValue: "text", testId: "editor" }),
    actions: [
      click('[data-testid="editor-format-link"]'),
      type("data:text/html,a", '[data-testid="editor-link-url"]'),
    ],
    field: '[data-testid="editor-link-url"]',
  },
];

/** Every form control, with what somebody does in it. */
const CONTROLS: ReadonlyArray<{
  readonly name: string;
  readonly draw: (report: Report) => ReactElement;
  readonly actions: readonly Action[];
}> = [
  {
    name: "TextField",
    draw: (report) => createElement(TextField, { onChange: report }),
    actions: [type("abc")],
  },
  {
    name: "TextArea",
    draw: (report) => createElement(TextArea, { onChange: report }),
    actions: [type("abc")],
  },
  {
    name: "SearchInput",
    draw: (report) => createElement(SearchInput, { onChange: report }),
    actions: [type("abc")],
  },
  {
    name: "PasswordInput",
    draw: (report) => createElement(PasswordInput, { onChange: report }),
    actions: [type("abc")],
  },
  {
    name: "MarkdownInput",
    draw: (report) => createElement(MarkdownInput, { onChange: report }),
    actions: [type("abc")],
  },
  {
    name: "NumberInput",
    draw: (report) => createElement(NumberInput, { onChange: report }),
    actions: [type("12")],
  },
  {
    name: "CurrencyInput",
    draw: (report) => createElement(CurrencyInput, { onChangeMinorUnits: report }),
    actions: [type("12")],
  },
  {
    name: "PhoneInput",
    draw: (report) => createElement(PhoneInput, { onChange: report }),
    actions: [type("4155550199")],
  },
  {
    name: "OtpInput",
    draw: (report) => createElement(OtpInput, { length: 4, onChange: report }),
    actions: [type("1", "input"), type("2", "input:nth-of-type(2), input")],
  },
  {
    name: "PinPad",
    draw: (report) => createElement(PinPad, { length: 4, onChange: report }),
    actions: [choose("1"), choose("2")],
  },
  {
    name: "Checkbox",
    draw: (report) => createElement(Checkbox, { label: "Yes", onCheckedChange: report }),
    actions: [click('[role="checkbox"]')],
  },
  {
    name: "Switch",
    draw: (report) => createElement(Switch, { label: "Yes", onCheckedChange: report }),
    actions: [click('[role="switch"]')],
  },
  {
    name: "CheckboxGroup",
    draw: (report) =>
      createElement(CheckboxGroup, { label: "Pick", options: OPTIONS, onChange: report }),
    actions: [click('[role="checkbox"]')],
  },
  {
    name: "RadioGroup",
    draw: (report) =>
      createElement(RadioGroup, { label: "Pick", options: OPTIONS, onChange: report }),
    actions: [click('[role="radio"]')],
  },
  {
    name: "SegmentedControl",
    draw: (report) =>
      createElement(SegmentedControl, { options: OPTIONS, testId: "control", onChange: report }),
    actions: [click('[data-testid="control-option-b"]')],
  },
  {
    name: "Select",
    draw: (report) =>
      createElement(Select, { options: OPTIONS, onChange: report, testId: "control" }),
    actions: [press("ArrowDown", '[role="combobox"]'), choose("Beta")],
  },
  {
    name: "MultiSelect",
    draw: (report) => createElement(MultiSelect, { options: OPTIONS, onChange: report }),
    actions: [press("ArrowDown", '[role="combobox"]'), choose("Beta")],
  },
  {
    name: "Combobox",
    draw: (report) => createElement(Combobox, { options: OPTIONS, onChange: report }),
    actions: [type("Be"), press("Enter", "input")],
  },
  {
    name: "DatePicker",
    draw: (report) => createElement(DatePicker, { onChange: report }),
    actions: [type("2026-12-24")],
  },
  {
    name: "DateRangePicker",
    draw: (report) =>
      createElement(DateRangePicker, {
        onChange: report,
        presets: [{ id: "fair", label: "Fair", start: "2026-05-01", end: "2026-05-03" }],
      }),
    actions: [choose("Fair")],
  },
  {
    name: "TimePicker",
    draw: (report) => createElement(TimePicker, { onChange: report }),
    actions: [press("ArrowUp", '[role="spinbutton"]')],
  },
  {
    name: "DurationPicker",
    draw: (report) => createElement(DurationPicker, { onChange: report }),
    actions: [press("ArrowUp", '[role="spinbutton"]')],
  },
  {
    name: "Slider",
    draw: (report) => createElement(Slider, { defaultValue: 40, onChange: report }),
    actions: [press("ArrowRight", '[role="slider"]')],
  },
  {
    name: "RangeSlider",
    draw: (report) => createElement(RangeSlider, { defaultValue: [20, 40], onChange: report }),
    actions: [press("ArrowRight", '[role="slider"]')],
  },
  {
    name: "Rating",
    draw: (report) => createElement(Rating, { defaultValue: 2, onChange: report }),
    actions: [press("ArrowRight", '[tabindex="0"]')],
  },
  {
    name: "ColorPicker",
    draw: (report) => createElement(ColorPicker, { defaultValue: "#112233", onChange: report }),
    actions: [press("ArrowRight", '[role="slider"]')],
  },
  {
    name: "TagInput",
    draw: (report) => createElement(TagInput, { onChange: report }),
    actions: [type("abc"), press("Enter", "input")],
  },
];

await describe("form controls in a FormField", async () => {
  for (const [kind, field] of [
    ["FormField", FormField],
    ["FormField.Root", FormField.Root],
  ] as const) {
    // oxlint-disable-next-line no-await-in-loop -- one test after the other
    await it(`checks what each control shows after a change in ${kind}`, () => {
      const wrong: string[] = [];
      for (const { name, draw, actions } of CONTROLS) {
        const checked: unknown[] = [];
        const reported: unknown[] = [];
        const validate = (value: unknown): undefined => {
          checked.push(value);
        };
        const report: Report = (value) => {
          reported.push(value);
        };
        const tree = DomTestController.renderWeb(
          createElement(
            VolouxProvider,
            { config: { defaults: { formField: { validationMode: "onChange" } } } },
            createElement(field, { validate }, draw(report)),
          ),
        );
        try {
          for (const action of actions) {
            action(tree);
          }
          assert.ok(reported.length > 0, `${name} reports a change`);
          // The same value, once for each change.
          if (JSON.stringify(checked) !== JSON.stringify(reported)) {
            wrong.push(`${name}: ${JSON.stringify(checked)} for ${JSON.stringify(reported)}`);
          }
        } finally {
          tree.unmount();
        }
      }
      assert.deepEqual(wrong, []);
    });
  }

  await it("describes each control with the message of its field and marks it as not valid", () => {
    const wrong: string[] = [];
    for (const { name, draw } of [
      ...CONTROLS,
      { name: "RichTextEditor", draw: () => createElement(RichTextEditor) },
      { name: "SignaturePad", draw: () => createElement(SignaturePad) },
      { name: "FileUpload", draw: () => createElement(FileUpload, { files: [] }) },
    ]) {
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          null,
          createElement(
            FormField,
            { error: "Not yet", fieldId: "field", hint: "Help", label: "Label", testId: "around" },
            draw(() => undefined),
          ),
        ),
      );
      try {
        const described = tree.queryAll(
          '[aria-describedby~="field-error"]:not([data-testid="around"])',
        );
        if (described.length === 0) {
          wrong.push(`${name} is not described by the message`);
        }
        if (!described.some((element) => element.getAttribute("aria-invalid") === "true")) {
          wrong.push(`${name} is not marked`);
        }
        const ids = tree.queryAll("[id]").map((element) => element.id);
        const twice = ids.filter((id, index) => ids.indexOf(id) !== index);
        if (twice.length > 0) {
          wrong.push(`${name} has the id ${twice.join(", ")} twice`);
        }
      } finally {
        tree.unmount();
      }
    }
    assert.deepEqual(wrong, []);
  });

  await it("names a control by its own label, and by the label of the field when it has none", () => {
    for (const control of [Checkbox, Switch]) {
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          null,
          createElement(
            FormField,
            { fieldId: "own", label: "Terms" },
            createElement(control, { label: "I agree" }),
          ),
          createElement(FormField, { fieldId: "none", label: "Sound" }, createElement(control)),
        ),
      );
      try {
        const [own, none] = ["own", "none"].map((id) => tree.query(`[id="${id}"][aria-checked]`));
        const labelId = own?.getAttribute("aria-labelledby") ?? "";
        assert.equal(tree.query(`[id="${labelId}"]`)?.textContent, "I agree");
        assert.equal(none?.getAttribute("aria-labelledby"), null);
        assert.equal(tree.query('label[for="none"]')?.textContent, "Sound");
      } finally {
        tree.unmount();
      }
    }
  });

  await it("keeps the fields inside other components out of the field around them", () => {
    const wrong: string[] = [];
    for (const [name, element] of Object.entries({
      AlertDialog: createElement(AlertDialog, {
        confirmPhrase: "delete",
        defaultOpen: true,
        portalDisabled: true,
        title: "Delete it?",
      }),
      CheckboxGroup: createElement(CheckboxGroup, {
        label: "Pick",
        options: OPTIONS,
        selectAllLabel: "All",
      }),
      CommentThread: createElement(CommentThread, {
        comments: [{ id: "1", author: "Ada", body: "Hi", timestamp: "2026-05-01" }],
        onReply: () => undefined,
      }),
      DataTable: createElement(DataTable<{ readonly id: string }>, {
        columns: [{ id: "id", header: "Id" }],
        filterable: true,
        getRowId: (row) => row.id,
        rows: [{ id: "1" }, { id: "2" }],
        selectable: true,
      }),
      FilterBar: createElement(FilterBar, {
        activeFilters: [],
        facets: [{ id: "name", label: "Name" }],
        onChange: () => undefined,
        onSearchChange: () => undefined,
      }),
    })) {
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          null,
          createElement(FormField, { fieldId: "field", label: "Label" }, element),
        ),
      );
      try {
        for (const input of tree.queryAll("input, textarea, [role=checkbox]")) {
          if (input.id === "field" || input.getAttribute("aria-labelledby") === "field-label") {
            wrong.push(`${name}: ${input.outerHTML.slice(0, 120)}`);
          }
        }
      } finally {
        tree.unmount();
      }
    }
    assert.deepEqual(wrong, []);
  });

  await it("submits a form with Enter in its own fields, not in those that only help with a component", () => {
    const wrong: string[] = [];
    for (const { name, element, actions = [], field, isOfForm = false } of FIELDS_IN_FORMS) {
      const tree = DomTestController.renderWeb(createElement(VolouxProvider, null, element));
      try {
        for (const action of actions) {
          action(tree);
        }
        if (leavesEnter(part(tree, field)) !== isOfForm) {
          wrong.push(name);
        }
      } finally {
        tree.unmount();
      }
    }
    assert.deepEqual(wrong, []);
  });
});
