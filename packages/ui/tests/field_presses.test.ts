import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  Card,
  ChatComposer,
  Combobox,
  CommandPalette,
  CurrencyInput,
  DatePicker,
  NumberInput,
  Pagination,
  PasswordInput,
  PhoneInput,
  SearchInput,
  Select,
  TagInput,
  TextArea,
  TextField,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

const FIELD = "input, textarea, [role='spinbutton']";
const OPTIONS = [{ value: "a", label: "Apple" }];

const FIELDS: ReadonlyArray<{ readonly name: string; readonly element: ReactElement }> = [
  { name: "ChatComposer", element: createElement(ChatComposer) },
  { name: "Combobox", element: createElement(Combobox, { options: OPTIONS }) },
  {
    name: "CommandPalette",
    element: createElement(CommandPalette, {
      items: [{ id: "a", label: "A" }],
      open: true,
      portalDisabled: true,
    }),
  },
  { name: "CurrencyInput", element: createElement(CurrencyInput, { currency: "EUR" }) },
  { name: "DatePicker", element: createElement(DatePicker) },
  { name: "DatePicker with parts", element: createElement(DatePicker, { segmented: true }) },
  { name: "NumberInput", element: createElement(NumberInput) },
  {
    name: "Pagination",
    element: createElement(Pagination, { page: 1, showJumpInput: true, totalPages: 9 }),
  },
  { name: "PasswordInput", element: createElement(PasswordInput) },
  { name: "PhoneInput", element: createElement(PhoneInput) },
  { name: "SearchInput", element: createElement(SearchInput) },
  { name: "TagInput", element: createElement(TagInput) },
  { name: "TextArea", element: createElement(TextArea) },
  { name: "TextField", element: createElement(TextField) },
  {
    name: "TextField with an inner label",
    element: createElement(TextField, { label: "Name", labelMode: "floating" }),
  },
];

/** Browsers make a field 20 letters wide, unless its width is a share of the row or none at all. */
const WIDTHS: ReadonlySet<string | undefined> = new Set(["100%", "0px"]);

function pressBeside(field: Element | null): void {
  const box = field?.parentElement ?? null;
  assert.ok(box !== null, "expected a field");
  act(() => {
    box.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
  });
}

await describe("presses in the frame of a text field", async () => {
  for (const { name, element } of FIELDS) {
    // oxlint-disable-next-line no-await-in-loop -- one test for each field
    await it(`${name} takes a press beside its text`, () => {
      const page = DomTestController.renderWeb(
        createElement(VolouxProvider, { config: { preset: "elevated" } }, element),
      );
      try {
        const field = page.query(FIELD);
        act(() => {
          field?.blur();
        });
        pressBeside(field);
        assert.equal(field?.ownerDocument.activeElement, page.query(FIELD));
      } finally {
        page.unmount();
      }
    });
  }

  await it("does not keep a row from getting narrow", () => {
    for (const { name, element } of FIELDS) {
      const page = DomTestController.renderWeb(
        createElement(VolouxProvider, { config: { preset: "elevated" } }, element),
      );
      try {
        const field = page.query("input, textarea");
        assert.ok(field === null || WIDTHS.has(field.style.width), name);
      } finally {
        page.unmount();
      }
    }
  });

  await it("does not press the card that the field is in", () => {
    let presses = 0;
    const handlePress = (): void => {
      presses += 1;
    };
    for (const { name, element } of FIELDS) {
      const page = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset: "elevated" } },
          createElement(Card, { onPress: handlePress }, element),
        ),
      );
      try {
        act(() => {
          page.query(FIELD)?.parentElement?.click();
        });
        assert.equal(presses, 0, name);
      } finally {
        page.unmount();
      }
    }
  });

  await it("belongs to the field, too, where a prefix, a suffix, or an icon is", () => {
    const page = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TextField, {
          clearable: true,
          defaultValue: "voloux",
          prefix: createElement("i", { id: "prefix" }, "https://"),
          suffix: createElement("i", { id: "suffix" }, ".com"),
          testId: "field",
        }),
      ),
    );
    try {
      const field = page.getByTestId("field");
      for (const affix of ["#prefix", "#suffix"]) {
        act(() => {
          field.blur();
          page
            .query(affix)
            ?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
        });
        assert.equal(field.ownerDocument.activeElement, field, affix);
      }
    } finally {
      page.unmount();
    }
  });

  await it("puts the cursor into the search field of an open list", () => {
    const page = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(Select, { options: OPTIONS, searchable: true, testId: "select" }),
      ),
    );
    try {
      act(() => {
        page.query("[aria-haspopup]")?.click();
      });
      const search = page.container.ownerDocument.querySelector("input");
      act(() => {
        search?.blur();
      });
      pressBeside(search);
      assert.equal(search?.ownerDocument.activeElement, search);
    } finally {
      page.unmount();
    }
  });
});
