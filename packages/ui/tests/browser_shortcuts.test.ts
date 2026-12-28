import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { isBrowserShortcut } from "../dist/core/index.js";
import {
  Accordion,
  ActionSheet,
  AudioPlayer,
  BottomSheet,
  BottomTabBar,
  Breadcrumbs,
  Calendar,
  Carousel,
  ChartSuite,
  CodeBlock,
  ColorPicker,
  Combobox,
  CommandPalette,
  ContextMenu,
  CurrencyInput,
  DataTable,
  DatePicker,
  DiffViewer,
  DropdownMenu,
  DurationPicker,
  ImageCropper,
  KanbanBoard,
  Lightbox,
  MarkdownInput,
  MultiSelect,
  NavigationRail,
  NotificationCenter,
  NumberInput,
  OtpInput,
  PhoneInput,
  PinPad,
  PricingTable,
  RadioGroup,
  RangeSlider,
  Rating,
  ReactionPicker,
  RichTextEditor,
  ScheduleView,
  SearchInput,
  SegmentedControl,
  Select,
  Slider,
  SortableList,
  SplitButton,
  SwipeableRow,
  Tabs,
  TimePicker,
  TreeView,
  VideoPlayer,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

const OPTIONS = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
];
const ITEMS = [
  { id: "a", label: "Alpha", icon: "star" as const },
  { id: "b", label: "Beta", icon: "star" as const },
];
const PAGES = ["Home", "Shop", "Shoes", "Boots"].map((label) => ({ id: label, label }));
const SECTIONS = [
  { id: "a", title: "Alpha", content: "Text" },
  { id: "b", title: "Beta", content: "Text" },
];
const NODES = [
  { id: "a", label: "Alpha" },
  { id: "b", label: "Beta" },
];
const TABS = [
  { value: "a", label: "Alpha", content: "Text" },
  { value: "b", label: "Beta", content: "Text" },
];
const COLUMNS = [
  { id: "a", title: "Alpha", cards: [{ id: "c", title: "Card" }] },
  { id: "b", title: "Beta", cards: [] },
];
const FIELDS = [
  { id: "id", header: "Id" },
  { id: "name", header: "Name" },
];

function noop(): void {
  // The app has nothing to do.
}

function readId(row: { readonly id: string }): string {
  return row.id;
}

const CONTROLS: Readonly<Record<string, ReactElement>> = {
  Accordion: createElement(Accordion, { items: SECTIONS }),
  ActionSheet: createElement(ActionSheet, { defaultOpen: true, actions: ITEMS }),
  AudioPlayer: createElement(AudioPlayer, {
    durationSec: 90,
    src: "https://example.com/a.mp3",
    title: "Song",
  }),
  BottomSheet: createElement(BottomSheet, { defaultOpen: true, title: "Sheet" }, "Text"),
  BottomTabBar: createElement(BottomTabBar, { items: ITEMS, activeId: "a", onSelect: noop }),
  Breadcrumbs: createElement(Breadcrumbs, { items: PAGES, maxItems: 2 }),
  Calendar: createElement(Calendar, { year: 2026, month: 11 }),
  Carousel: createElement(Carousel, { slides: SECTIONS }),
  ChartSuite: createElement(ChartSuite, {
    type: "bar",
    series: [
      {
        id: "s",
        label: "Sales",
        data: [
          { label: "Jan", value: 1 },
          { label: "Feb", value: 2 },
        ],
      },
    ],
  }),
  CodeBlock: createElement(CodeBlock, { code: "a\nb", language: "ts" }),
  ColorPicker: createElement(ColorPicker, { defaultValue: "#2563EB" }),
  Combobox: createElement(Combobox, { ariaLabel: "City", options: OPTIONS }),
  CommandPalette: createElement(CommandPalette, { defaultOpen: true, items: ITEMS }),
  ContextMenu: createElement(ContextMenu, { defaultOpen: true, items: ITEMS, trigger: "Area" }),
  CurrencyInput: createElement(CurrencyInput, { currency: "USD", defaultMinorUnits: 100 }),
  DataTable: createElement(DataTable<{ readonly id: string; readonly name: string }>, {
    columns: FIELDS,
    getRowId: readId,
    gridNavigation: true,
    rows: [
      { id: "1", name: "One" },
      { id: "2", name: "Two" },
    ],
  }),
  DatePicker: createElement(DatePicker, { defaultValue: "2026-12-14", segmented: true }),
  DiffViewer: createElement(DiffViewer, { before: "a", after: "b" }),
  DropdownMenu: createElement(DropdownMenu, { defaultOpen: true, items: ITEMS, trigger: "Menu" }),
  DurationPicker: createElement(DurationPicker, { defaultTotalSeconds: 90 }),
  ImageCropper: createElement(ImageCropper, { src: "https://example.com/a.png", alt: "Portrait" }),
  KanbanBoard: createElement(KanbanBoard, { columns: COLUMNS, onMoveCard: noop }),
  Lightbox: createElement(Lightbox, {
    defaultOpen: true,
    items: [
      { src: "https://example.com/a.png", alt: "A" },
      { src: "https://example.com/b.png", alt: "B" },
    ],
  }),
  MarkdownInput: createElement(MarkdownInput, { defaultValue: "Text" }),
  MultiSelect: createElement(MultiSelect, { ariaLabel: "Cities", options: OPTIONS }),
  NavigationRail: createElement(NavigationRail, { items: ITEMS, activeId: "a", onSelect: noop }),
  NotificationCenter: createElement(NotificationCenter, { items: [] }),
  NumberInput: createElement(NumberInput, { ariaLabel: "Guests", defaultValue: 2, max: 9, min: 0 }),
  OtpInput: createElement(OtpInput, { length: 4 }),
  PhoneInput: createElement(PhoneInput, { defaultValue: "5551234567" }),
  PinPad: createElement(PinPad, { length: 4 }),
  PricingTable: createElement(PricingTable, {
    tiers: [{ id: "a", name: "Pro", monthlyPrice: 20, annualPrice: 200, features: [] }],
  }),
  RadioGroup: createElement(RadioGroup, { defaultValue: "a", options: OPTIONS }),
  RangeSlider: createElement(RangeSlider, { defaultValue: [20, 80] }),
  Rating: createElement(Rating, { defaultValue: 3 }),
  ReactionPicker: createElement(ReactionPicker, {
    reactions: [{ id: "up", emoji: "👍", label: "Like", count: 1 }],
  }),
  RichTextEditor: createElement(RichTextEditor, { ariaLabel: "Notes" }),
  ScheduleView: createElement(ScheduleView, { events: [] }),
  SearchInput: createElement(SearchInput, { ariaLabel: "Search", recentQueries: ["Alpha"] }),
  SegmentedControl: createElement(SegmentedControl, { defaultValue: "a", options: OPTIONS }),
  Select: createElement(Select, { ariaLabel: "City", options: OPTIONS }),
  Slider: createElement(Slider, { defaultValue: 50 }),
  SortableList: createElement(SortableList, { items: ITEMS, onReorder: noop }),
  SplitButton: createElement(SplitButton, { label: "Save", menuItems: ITEMS }),
  SwipeableRow: createElement(
    SwipeableRow,
    { leadingActions: [{ id: "a", label: "Pin", onAction: noop }] },
    "Row",
  ),
  Tabs: createElement(Tabs, { items: TABS }),
  TimePicker: createElement(TimePicker, null),
  TreeView: createElement(TreeView, { nodes: NODES }),
  VideoPlayer: createElement(VideoPlayer, { src: "https://example.com/a.mp4", title: "Film" }),
};

/** Previous page, next page, start page, zoom, first tab, next tab, and the ends of the page. */
const BROWSER_KEYS: ReadonlyArray<{
  readonly key: string;
  readonly altKey?: boolean;
  readonly ctrlKey?: boolean;
  readonly metaKey?: boolean;
}> = [
  { key: "ArrowLeft", altKey: true },
  { key: "ArrowRight", altKey: true },
  { key: "ArrowLeft", metaKey: true },
  { key: "ArrowRight", metaKey: true },
  { key: "ArrowUp", metaKey: true },
  { key: "ArrowDown", metaKey: true },
  { key: "Home", altKey: true },
  { key: "0", ctrlKey: true },
  { key: "+", metaKey: true },
  { key: "-", ctrlKey: true },
  { key: "1", metaKey: true },
  { key: "PageDown", ctrlKey: true },
];

/** Whether something in the page has used the key, so that the browser does not get it. */
function takesKey(node: HTMLElement, init: KeyboardEventInit): boolean {
  const event = new KeyboardEvent("keydown", { ...init, bubbles: true, cancelable: true });
  act(() => {
    node.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

/** The keys of the browser that one of the controls in the page has used. */
function findTakenKeys(): readonly string[] {
  const selector = "button, input, [tabindex], [role='dialog']";
  const controls = [...document.querySelectorAll<HTMLElement>(selector)].slice(0, 12);
  assert.ok(controls.length > 0);
  return controls.flatMap((node) =>
    BROWSER_KEYS.filter((init) => takesKey(node, init)).map(
      (init) => `${node.getAttribute("role") ?? node.tagName}: ${JSON.stringify(init)}`,
    ),
  );
}

/** Holds Alt while the arrow keys move something that has no further place to go to. */
function takesMoveAtEdge(element: ReactElement, selector: string, key: string): boolean {
  const tree = DomTestController.renderWeb(
    createElement(VolouxProvider, { config: { preset: "elevated" } }, element),
  );
  try {
    const node = document.querySelector<HTMLElement>(selector);
    assert.ok(node !== null, selector);
    return takesKey(node, { key, altKey: true });
  } finally {
    tree.unmount();
  }
}

await describe("Keys of the browser", async () => {
  await it("tells them from the keys of a control", () => {
    for (const init of BROWSER_KEYS) {
      assert.equal(isBrowserShortcut(init), true, JSON.stringify(init));
      assert.equal(isBrowserShortcut({ key: init.key }), false, init.key);
    }
    // Alt with the vertical arrows opens and closes lists, and no browser moves with Enter.
    for (const key of ["ArrowUp", "ArrowDown", "Enter", " ", "Escape", "Tab", "Backspace"]) {
      assert.equal(isBrowserShortcut({ key, altKey: true }), false, key);
    }
    assert.equal(isBrowserShortcut({ key: "Enter", metaKey: true }), false);
  });

  for (const [name, element] of Object.entries(CONTROLS)) {
    // oxlint-disable-next-line no-await-in-loop -- The cases share one document.
    await it(`stay with the browser in ${name}`, () => {
      const tree = DomTestController.renderWeb(
        createElement(VolouxProvider, { config: { preset: "elevated" } }, element),
      );
      try {
        const closed = findTakenKeys();
        act(() => {
          document.querySelector<HTMLElement>("[aria-expanded='false']")?.click();
        });
        assert.deepEqual([...closed, ...findTakenKeys()], []);
      } finally {
        tree.unmount();
      }
    });
  }

  await it("do not leave the page when something cannot move any further", () => {
    const tabs = createElement(Tabs, { items: TABS, onReorder: noop, reorderable: true });
    assert.equal(takesMoveAtEdge(tabs, "[role='tab']", "ArrowLeft"), true, "Tabs");
    const board = createElement(KanbanBoard, { columns: COLUMNS, onMoveColumn: noop, testId: "x" });
    assert.equal(takesMoveAtEdge(board, "[data-testid='x-column-header-a']", "ArrowLeft"), true);
    const tree = createElement(TreeView, { draggable: true, nodes: NODES, onMoveNode: noop });
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowUp"]) {
      assert.equal(takesMoveAtEdge(tree, "[role='treeitem']", key), true, `TreeView ${key}`);
    }
    const table = createElement(DataTable<{ readonly id: string; readonly name: string }>, {
      columns: FIELDS,
      getRowId: readId,
      reorderableColumns: true,
      rows: [{ id: "1", name: "One" }],
    });
    assert.equal(takesMoveAtEdge(table, "[role='columnheader']", "ArrowLeft"), true, "DataTable");
  });
});
