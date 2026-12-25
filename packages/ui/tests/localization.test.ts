import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { deMessages } from "../dist/i18n/constants/de_messages.js";
import { formatMessage } from "../dist/i18n/index.js";
import {
  AlertDialog,
  Breadcrumbs,
  ChatComposer,
  CodeBlock,
  CommandPalette,
  DataTable,
  DatePicker,
  DateRangePicker,
  Drawer,
  DurationPicker,
  MultiSelect,
  NotificationCenter,
  Pagination,
  PasswordInput,
  PinPad,
  SearchInput,
  Sidebar,
  SignaturePad,
  TextArea,
  TextField,
  TimePicker,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

const noop = (): void => {};

/** Accessible names, placeholders, and visible text of everything on the page. */
function collectCopy(element: ReactElement): string {
  const tree = DomTestController.renderWeb(
    createElement(VolouxProvider, { locale: "de", messages: deMessages }, element),
  );
  try {
    const { body } = tree.container.ownerDocument;
    act(() => {
      body.querySelector<HTMLElement>("button[role=combobox]")?.click();
    });
    const attributes = [...body.querySelectorAll("*")].flatMap((node) =>
      ["aria-label", "placeholder"].map((name) => node.getAttribute(name) ?? ""),
    );
    return [...attributes, body.textContent].join("\n");
  } finally {
    tree.unmount();
  }
}

await describe("@voloux/ui localization", async () => {
  await it("takes the digits of every keyboard", () => {
    const values: Record<string, unknown> = {};
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(PinPad, {
          testId: "pin",
          onChange: (value) => {
            values["pin"] = value;
          },
        }),
        createElement(TimePicker, {
          hours: 10,
          minutes: 0,
          hourFormat: "24",
          testId: "time",
          onChange: (value) => {
            values["time"] = value.hours;
          },
        }),
        createElement(DurationPicker, {
          testId: "duration",
          onChange: (value) => {
            values["duration"] = value;
          },
        }),
        createElement(DatePicker, {
          defaultValue: "2026-03-15",
          segmented: true,
          testId: "date",
          onChange: (value) => {
            values["date"] = value;
          },
        }),
      ),
    );
    try {
      const press = (testId: string, key: string): void => {
        act(() => {
          DomTestController.dispatchKey(tree.getByTestId(testId), key);
        });
      };
      press("pin", "٤");
      press("time-hours", "٧");
      press("duration-minutes", "५");
      press("date-input-segment-month", "٩");
      assert.deepEqual(values, { pin: "4", time: 7, duration: 300, date: "2026-09-15" });
    } finally {
      tree.unmount();
    }
  });

  await it("shows the application's messages instead of built-in English text", () => {
    const table = createElement(DataTable<{ readonly id: string }>, {
      columns: [{ id: "name", header: "Name", sortable: true }],
      filterable: true,
      getRowId: (row) => row.id,
      onExportCsv: noop,
      pageSize: 1,
      paginated: true,
      renderExpandedRow: (row) => row.id,
      rows: [{ id: "a" }, { id: "b" }],
      selectable: true,
    });
    const cases: ReadonlyArray<readonly [string, ReactElement, readonly string[]]> = [
      [
        "DataTable",
        table,
        [
          deMessages.selectAllRows,
          deMessages.filterRows,
          deMessages.exportCsv,
          formatMessage(deMessages.selectRow, { id: "a" }),
          formatMessage(deMessages.expandRow, { id: "a" }),
          formatMessage(deMessages.sortBy, { column: "Name" }),
          formatMessage(deMessages.showingRange, { start: 1, end: 1, total: 2 }),
          deMessages.previousPage,
          deMessages.nextPage,
        ],
      ],
      [
        "Pagination",
        createElement(Pagination, {
          onPageChange: noop,
          onPageSizeChange: noop,
          page: 1,
          pageSize: 10,
          pageSizeOptions: [10, 20],
          showJumpInput: true,
          totalPages: 9,
        }),
        [deMessages.previousPage, deMessages.jumpToPage, deMessages.itemsPerPage],
      ],
      [
        "DateRangePicker",
        createElement(DateRangePicker, {}),
        [deMessages.jumpToToday, deMessages.clearDateRange],
      ],
      ["PasswordInput", createElement(PasswordInput, { label: "PIN" }), [deMessages.showPassword]],
      [
        "SearchInput",
        createElement(SearchInput, { defaultValue: "x" }),
        [deMessages.search, deMessages.searchPlaceholder, deMessages.clearSearch],
      ],
      [
        "TextField",
        createElement(TextField, { clearable: true, defaultValue: "x", label: "Name" }),
        [deMessages.clearInput],
      ],
      [
        "TextArea",
        createElement(TextArea, { label: "Text", resizable: "vertical" }),
        [deMessages.resizeTextArea],
      ],
      [
        "MultiSelect",
        createElement(MultiSelect, { options: [{ value: "a", label: "A" }] }),
        [deMessages.searchPlaceholder, deMessages.selectAll],
      ],
      [
        "CommandPalette",
        createElement(CommandPalette, { items: [{ id: "a", label: "Alpha" }], open: true }),
        [deMessages.commandResults, deMessages.navigate, deMessages.select, deMessages.close],
      ],
      [
        "AlertDialog",
        createElement(AlertDialog, { confirmPhrase: "LOESCHEN", open: true, title: "Projekt" }),
        [formatMessage(deMessages.typeToConfirm, { phrase: "LOESCHEN" })],
      ],
      [
        "Drawer",
        createElement(Drawer, { open: true, resizable: true, title: "Filter" }),
        [deMessages.resizeDrawer],
      ],
      [
        "Sidebar",
        createElement(Sidebar, { resizable: true, sections: [] }),
        [deMessages.resizeSidebar],
      ],
      [
        "Breadcrumbs",
        createElement(Breadcrumbs, {
          items: ["a", "b", "c", "d", "e"].map((id) => ({ id, label: id, href: `/${id}` })),
          maxItems: 3,
        }),
        [deMessages.breadcrumbsOverflow],
      ],
      ["CodeBlock", createElement(CodeBlock, { code: "let a;" }), [deMessages.copy]],
      [
        "ChatComposer",
        createElement(ChatComposer, {
          attachments: [{ id: "a", name: "plan.pdf" }],
          onRemoveAttachment: noop,
        }),
        [formatMessage(deMessages.removeItem, { label: "plan.pdf" })],
      ],
      ["SignaturePad", createElement(SignaturePad, {}), [deMessages.undo, deMessages.clear]],
      [
        "NotificationCenter",
        createElement(NotificationCenter, { items: [] }),
        [deMessages.notificationsRegion],
      ],
    ];

    for (const [name, element, expected] of cases) {
      const copy = collectCopy(element);
      for (const text of expected) {
        assert.ok(copy.includes(text), `${name} does not show "${text}"`);
      }
    }
  });
});
