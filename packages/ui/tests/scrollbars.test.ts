import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  ActionSheet,
  AlertDialog,
  BottomSheet,
  CodeBlock,
  CommandPalette,
  Drawer,
  KanbanBoard,
  List,
  Modal,
  MultiSelect,
  RichTextEditor,
  ScrollArea,
  Select,
  Sidebar,
  TextArea,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

const options = [{ value: "a", label: "A" }];
const noop = (): void => undefined;

const ELEMENTS: Readonly<Record<string, ReactElement>> = {
  ActionSheet: createElement(ActionSheet, {
    actions: [{ id: "a", label: "A", onPress: noop }],
    defaultOpen: true,
  }),
  AlertDialog: createElement(AlertDialog, {
    defaultOpen: true,
    description: "Text",
    onConfirm: noop,
    title: "Delete",
  }),
  BottomSheet: createElement(BottomSheet, { defaultOpen: true, title: "Sheet" }, "Text"),
  CodeBlock: createElement(CodeBlock, { code: "const a = 1;" }),
  CommandPalette: createElement(CommandPalette, {
    defaultOpen: true,
    items: [{ id: "a", label: "A" }],
  }),
  Drawer: createElement(Drawer, { defaultOpen: true, title: "Drawer" }, "Text"),
  KanbanBoard: createElement(KanbanBoard, { columns: [{ id: "a", title: "A", cards: [] }] }),
  List: createElement(List, { items: ["a"], renderItem: () => "A" }),
  Modal: createElement(Modal, { defaultOpen: true, title: "Modal" }, "Text"),
  MultiSelect: createElement(MultiSelect, { options, testId: "control" }),
  RichTextEditor: createElement(RichTextEditor, { defaultValue: "Text", maxRows: 4 }),
  ScrollArea: createElement(ScrollArea, null, "Text"),
  Select: createElement(Select, { options, testId: "control" }),
  Sidebar: createElement(Sidebar, {
    activeId: "a",
    onSelect: noop,
    sections: [{ id: "main", title: "Main", items: [{ id: "a", label: "A" }] }],
  }),
  TextArea: createElement(TextArea, { ariaLabel: "Text" }),
};

function scrolls(node: HTMLElement): boolean {
  const { overflow, overflowX, overflowY } = node.style;
  return (
    node.tagName === "TEXTAREA" ||
    [overflow, overflowX, overflowY].some((value) => value === "auto" || value === "scroll")
  );
}

await describe("@voloux/ui scrollbars", async () => {
  for (const [name, element] of Object.entries(ELEMENTS)) {
    // oxlint-disable-next-line no-await-in-loop -- The cases share one document.
    await it(`follow the configuration in every part that scrolls: ${name}`, () => {
      for (const scrollbar of ["native", "overlay-thin", "hidden"] as const) {
        const page = DomTestController.renderWeb(
          createElement(VolouxProvider, { config: { layout: { scrollbar } } }, element),
        );
        try {
          act(() => {
            page.query('[data-testid="control-trigger"]')?.click();
          });
          const areas = [
            ...page.container.ownerDocument.querySelectorAll<HTMLElement>("[style]"),
          ].filter(scrolls);
          assert.ok(areas.length > 0, "something scrolls");
          assert.deepEqual(
            areas.map((area) => area.dataset.vxScrollbar),
            areas.map(() => scrollbar),
          );
        } finally {
          page.unmount();
        }
      }
    });
  }
});
