import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  AlertDialog,
  ChatComposer,
  ColorPicker,
  Combobox,
  CommandPalette,
  CommentThread,
  DataTable,
  DatePicker,
  FilterBar,
  MarkdownInput,
  MultiSelect,
  OtpInput,
  Pagination,
  PasswordInput,
  PhoneInput,
  ReactionPicker,
  SearchInput,
  Select,
  TagInput,
  TextArea,
  TextField,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

interface Field {
  readonly name: string;
  readonly element: ReactElement;
  /** The part to press before the field is there. */
  readonly open?: string;
  readonly field?: string;
  /** Whether capitals, corrections, and a spell checker would do harm to the text. */
  readonly isLiteral: boolean;
  readonly enterKey?: string;
  readonly autoComplete?: string;
}

const OPTIONS = [
  { value: "a", label: "Apple" },
  { value: "b", label: "Banana" },
];

const FIELDS: readonly Field[] = [
  {
    name: "AlertDialog, phrase",
    element: createElement(AlertDialog, {
      confirmPhrase: "delete",
      defaultOpen: true,
      portalDisabled: true,
      title: "Delete it?",
    }),
    isLiteral: true,
    enterKey: "done",
  },
  {
    name: "ChatComposer",
    element: createElement(ChatComposer),
    isLiteral: false,
    enterKey: "send",
  },
  { name: "ColorPicker", element: createElement(ColorPicker), isLiteral: true, enterKey: "done" },
  {
    name: "Combobox",
    element: createElement(Combobox, { options: OPTIONS }),
    isLiteral: true,
    enterKey: "done",
  },
  {
    name: "CommandPalette",
    element: createElement(CommandPalette, {
      items: [{ id: "a", label: "A" }],
      open: true,
      portalDisabled: true,
    }),
    isLiteral: true,
    enterKey: "enter",
  },
  {
    name: "CommentThread, reply",
    element: createElement(CommentThread, {
      comments: [{ id: "1", author: "Ada", body: "Hi", timestamp: "2026-05-01" }],
      onReply: () => undefined,
      testId: "x",
    }),
    open: '[data-testid="x-reply-toggle-1"]',
    isLiteral: false,
    enterKey: "send",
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
    isLiteral: true,
    enterKey: "search",
  },
  { name: "DatePicker", element: createElement(DatePicker), isLiteral: true, enterKey: "done" },
  {
    name: "FilterBar, value",
    element: createElement(FilterBar, {
      activeFilters: [],
      facets: [{ id: "name", label: "Name" }],
      onChange: () => undefined,
      testId: "x",
    }),
    field: '[data-testid="x-value"]',
    isLiteral: true,
    enterKey: "done",
  },
  { name: "MarkdownInput", element: createElement(MarkdownInput), isLiteral: false },
  {
    name: "MultiSelect, search",
    element: createElement(MultiSelect, { options: OPTIONS, searchable: true, testId: "x" }),
    open: '[data-testid="x-trigger"]',
    field: '[data-testid="x-search"]',
    isLiteral: true,
    enterKey: "enter",
  },
  {
    name: "OtpInput",
    element: createElement(OtpInput),
    isLiteral: true,
    autoComplete: "one-time-code",
  },
  {
    name: "Pagination",
    element: createElement(Pagination, { page: 1, showJumpInput: true, totalPages: 9 }),
    isLiteral: false,
    enterKey: "go",
  },
  {
    name: "PasswordInput",
    element: createElement(PasswordInput),
    isLiteral: true,
    autoComplete: "current-password",
  },
  {
    name: "PhoneInput, search of a country",
    element: createElement(PhoneInput, { testId: "x" }),
    open: '[aria-haspopup="listbox"]',
    field: '[data-testid="x-country-search"]',
    isLiteral: true,
    enterKey: "done",
  },
  {
    name: "ReactionPicker, search",
    element: createElement(ReactionPicker, {
      expandable: true,
      reactions: [{ id: "heart", emoji: "\u2764", label: "Heart", count: 1 }],
      testId: "x",
    }),
    open: '[data-testid="x-expand"]',
    field: '[data-testid="x-search"]',
    isLiteral: true,
    enterKey: "done",
  },
  { name: "SearchInput", element: createElement(SearchInput), isLiteral: true, enterKey: "search" },
  {
    name: "Select, search",
    element: createElement(Select, { options: OPTIONS, searchable: true, testId: "x" }),
    open: '[data-testid="x-trigger"]',
    field: '[data-testid="x-search"]',
    isLiteral: true,
    enterKey: "done",
  },
  { name: "TagInput", element: createElement(TagInput), isLiteral: true, enterKey: "enter" },
  { name: "TextArea", element: createElement(TextArea), isLiteral: false },
  {
    name: "TextArea for code",
    element: createElement(TextArea, {
      autoCapitalize: "none",
      autoCorrect: false,
      spellCheck: false,
    }),
    isLiteral: true,
  },
  { name: "TextField", element: createElement(TextField), isLiteral: false },
  {
    name: "TextField for a user name",
    element: createElement(TextField, {
      autoCapitalize: "none",
      autoComplete: "username",
      autoCorrect: false,
      enterKeyHint: "next",
      spellCheck: false,
    }),
    isLiteral: true,
    enterKey: "next",
    autoComplete: "username",
  },
];

await describe("text fields and the keyboards of phones", async () => {
  for (const { name, element, open, field, isLiteral, enterKey, autoComplete } of FIELDS) {
    // oxlint-disable-next-line no-await-in-loop -- one test for each field
    await it(`${name} tells what its text is and what Enter does`, () => {
      const page = DomTestController.renderWeb(createElement(VolouxProvider, null, element));
      try {
        const { ownerDocument } = page.container;
        if (open !== undefined) {
          act(() => {
            ownerDocument.querySelector<HTMLElement>(open)?.click();
          });
        }
        const input = ownerDocument.querySelector(field ?? "input, textarea");
        assert.ok(input !== null, "expected a field");
        const read = (attribute: string): string | null => input.getAttribute(attribute);
        assert.deepEqual(
          {
            capitals: read("autocapitalize"),
            corrects: read("autocorrect"),
            enterKey: read("enterkeyhint"),
            spelling: read("spellcheck"),
          },
          {
            capitals: isLiteral ? "none" : null,
            corrects: isLiteral ? "off" : null,
            enterKey: enterKey ?? null,
            spelling: isLiteral ? "false" : null,
          },
        );
        if (autoComplete !== undefined) {
          assert.equal(read("autocomplete"), autoComplete);
        }
      } finally {
        page.unmount();
      }
    });
  }

  await it("keeps the text of a password from a spell checker while it is shown", () => {
    const page = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(PasswordInput, { defaultValue: "secret", testId: "password" }),
      ),
    );
    try {
      act(() => {
        page.container.querySelector<HTMLElement>("button[aria-pressed]")?.click();
      });
      const field = page.getByTestId("password");
      assert.equal(field.getAttribute("type"), "text");
      assert.equal(field.getAttribute("spellcheck"), "false");
      assert.equal(field.getAttribute("autocorrect"), "off");
    } finally {
      page.unmount();
    }
  });
});
