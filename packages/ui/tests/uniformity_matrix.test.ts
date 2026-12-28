import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { StrictMode, act, createElement } from "react";
import { createRoot } from "react-dom/client";

import { DomTestController } from "@voloux/test-utils";
import { validPresets } from "@voloux/ui/config";

import {
  Accordion,
  ActionBar,
  ActionSheet,
  Alert,
  AlertDialog,
  AspectRatio,
  AudioPlayer,
  Avatar,
  AvatarGroup,
  BackToTop,
  Badge,
  Banner,
  Blockquote,
  BottomSheet,
  BottomTabBar,
  Breadcrumbs,
  Button,
  ButtonGroup,
  Calendar,
  Card,
  Carousel,
  ChartSuite,
  ChatComposer,
  ChatThread,
  Checkbox,
  CheckboxGroup,
  Chip,
  Coachmark,
  CodeBlock,
  Collapsible,
  ColorPicker,
  Combobox,
  CommandPalette,
  CommentThread,
  Container,
  ContextMenu,
  CopyButton,
  CurrencyInput,
  DataTable,
  DatePicker,
  DateRangePicker,
  DiffViewer,
  Divider,
  Drawer,
  DropdownMenu,
  DurationPicker,
  EmptyState,
  FileUpload,
  FilterBar,
  FloatingActionButton,
  FormField,
  Grid,
  Heading,
  Highlight,
  HoldToConfirmButton,
  HoverCard,
  Icon,
  IconButton,
  Image,
  ImageCropper,
  InlineCode,
  KanbanBoard,
  Kbd,
  KeyValueList,
  Lightbox,
  Link,
  List,
  MapSurface,
  MarkdownInput,
  Masonry,
  Modal,
  MultiSelect,
  NavigationRail,
  NotificationCenter,
  NumberInput,
  OtpInput,
  Pagination,
  PasswordInput,
  PhoneInput,
  PinPad,
  Popover,
  PricingTable,
  ProgressBar,
  ProgressRing,
  QrCode,
  RadioGroup,
  RangeSlider,
  Rating,
  ReactionPicker,
  RichTextEditor,
  ScheduleView,
  ScrollArea,
  SearchInput,
  SegmentedControl,
  Select,
  Sidebar,
  SignaturePad,
  Skeleton,
  SkipLink,
  Slider,
  SortableList,
  Spinner,
  SplitButton,
  SplitPane,
  Stack,
  StatCard,
  Stepper,
  StickyHeader,
  StreamingMessage,
  Surface,
  SwipeableRow,
  Switch,
  TableOfContents,
  Tabs,
  TagInput,
  Text,
  TextArea,
  TextField,
  TimePicker,
  Timeline,
  Toast,
  ToggleButton,
  Tooltip,
  TopAppBar,
  TreeView,
  VideoPlayer,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

const testsDir = dirname(fileURLToPath(import.meta.url));
const componentsDir = resolve(testsDir, "..", "src", "components");

const noop = (): void => {};

function buildAllComponentSamples(): ReadonlyArray<readonly [string, ReactElement]> {
  return [
    ["Surface", createElement(Surface, null, "Plane")],
    ["Stack", createElement(Stack, null, createElement(Text, null, "Item"))],
    ["Grid", createElement(Grid, { columns: 2 }, createElement(Text, null, "Cell"))],
    ["Masonry", createElement(Masonry, { columns: 2 }, createElement(Text, null, "Tile"))],
    ["Container", createElement(Container, null, "Content")],
    ["ScrollArea", createElement(ScrollArea, null, "Scrollable")],
    ["SplitPane", createElement(SplitPane, { primary: "A", secondary: "B" })],
    ["Divider", createElement(Divider, null)],
    ["AspectRatio", createElement(AspectRatio, { ratio: 16 / 9 }, "Frame")],
    ["StickyHeader", createElement(StickyHeader, { scrolled: true }, "Header")],
    ["Text", createElement(Text, null, "Body copy")],
    ["Heading", createElement(Heading, { level: 2 }, "Section")],
    ["CodeBlock", createElement(CodeBlock, { code: "const x = 1;", language: "ts" })],
    ["InlineCode", createElement(InlineCode, null, "voloux")],
    ["Blockquote", createElement(Blockquote, { author: "Voloux" }, "Quote")],
    ["Kbd", createElement(Kbd, { keys: ["mod", "K"] })],
    ["Highlight", createElement(Highlight, { text: "Voloux UI", queries: ["Voloux"] })],
    ["Icon", createElement(Icon, { name: "star-fill", ariaLabel: "Star" })],
    ["Button", createElement(Button, { onPress: noop }, "Save")],
    ["IconButton", createElement(IconButton, { ariaLabel: "Close", icon: "close", onPress: noop })],
    ["ButtonGroup", createElement(ButtonGroup, null, createElement(Button, null, "A"))],
    [
      "SplitButton",
      createElement(SplitButton, {
        label: "Deploy",
        onPress: noop,
        menuItems: [{ id: "1", label: "Staging" }],
      }),
    ],
    ["ToggleButton", createElement(ToggleButton, null, "Bold")],
    ["Link", createElement(Link, { href: "https://voloux.dev" }, "Docs")],
    [
      "FloatingActionButton",
      createElement(FloatingActionButton, { ariaLabel: "New", icon: "plus" }),
    ],
    ["CopyButton", createElement(CopyButton, { value: "token" })],
    ["HoldToConfirmButton", createElement(HoldToConfirmButton, { onConfirm: noop }, "Delete")],
    [
      "ActionBar",
      createElement(ActionBar, {
        selectedCount: 2,
        actions: [{ id: "del", label: "Delete", onPress: noop }],
        onClear: noop,
      }),
    ],
    ["FormField", createElement(FormField, { label: "Email" }, createElement(TextField, null))],
    ["TextField", createElement(TextField, { placeholder: "Name" })],
    ["TextArea", createElement(TextArea, { placeholder: "Notes" })],
    ["SearchInput", createElement(SearchInput, { placeholder: "Search" })],
    ["PasswordInput", createElement(PasswordInput, { placeholder: "Password" })],
    ["NumberInput", createElement(NumberInput, { defaultValue: 10 })],
    ["CurrencyInput", createElement(CurrencyInput, { minorUnits: 1999, currency: "USD" })],
    ["PhoneInput", createElement(PhoneInput, { defaultValue: "5551234567" })],
    ["OtpInput", createElement(OtpInput, { length: 6 })],
    ["PinPad", createElement(PinPad, { length: 4 })],
    ["TagInput", createElement(TagInput, { defaultTags: ["ui"] })],
    ["RichTextEditor", createElement(RichTextEditor, { defaultValue: "Hello" })],
    ["MarkdownInput", createElement(MarkdownInput, { defaultValue: "# Title" })],
    ["SignaturePad", createElement(SignaturePad, null)],
    ["Checkbox", createElement(Checkbox, { label: "Accept" })],
    ["CheckboxGroup", createElement(CheckboxGroup, { options: [{ value: "a", label: "Alpha" }] })],
    ["RadioGroup", createElement(RadioGroup, { options: [{ value: "a", label: "Alpha" }] })],
    ["Switch", createElement(Switch, { label: "Dark mode" })],
    [
      "SegmentedControl",
      createElement(SegmentedControl, {
        options: [
          { value: "a", label: "A" },
          { value: "b", label: "B" },
        ],
      }),
    ],
    ["Select", createElement(Select, { options: [{ value: "a", label: "Alpha" }] })],
    ["MultiSelect", createElement(MultiSelect, { options: [{ value: "a", label: "Alpha" }] })],
    ["Combobox", createElement(Combobox, { options: [{ value: "a", label: "Alpha" }] })],
    ["Slider", createElement(Slider, { defaultValue: 50 })],
    ["RangeSlider", createElement(RangeSlider, { defaultValue: [20, 80] })],
    ["ColorPicker", createElement(ColorPicker, { defaultValue: "#2563EB" })],
    ["Rating", createElement(Rating, { defaultValue: 4 })],
    ["FileUpload", createElement(FileUpload, { files: [] })],
    [
      "ReactionPicker",
      createElement(ReactionPicker, {
        reactions: [{ id: "up", emoji: "👍", label: "Like", count: 1 }],
      }),
    ],
    ["DatePicker", createElement(DatePicker, { defaultValue: "2026-12-14" })],
    [
      "DateRangePicker",
      createElement(DateRangePicker, { defaultValue: { start: "2026-12-01", end: "2026-12-14" } }),
    ],
    ["TimePicker", createElement(TimePicker, null)],
    ["DurationPicker", createElement(DurationPicker, { defaultTotalSeconds: 90 })],
    ["Calendar", createElement(Calendar, { year: 2026, month: 11 })],
    ["ScheduleView", createElement(ScheduleView, { events: [] })],
    ["TopAppBar", createElement(TopAppBar, { title: "Dashboard" })],
    [
      "BottomTabBar",
      createElement(BottomTabBar, {
        items: [{ id: "home", label: "Home", icon: "star" }],
        activeId: "home",
        onSelect: noop,
      }),
    ],
    [
      "NavigationRail",
      createElement(NavigationRail, {
        items: [{ id: "home", label: "Home", icon: "star" }],
        activeId: "home",
        onSelect: noop,
      }),
    ],
    [
      "Sidebar",
      createElement(Sidebar, {
        sections: [{ id: "main", title: "Main", items: [{ id: "home", label: "Home" }] }],
        activeId: "home",
        onSelect: noop,
      }),
    ],
    ["Tabs", createElement(Tabs, { items: [{ value: "t1", label: "One", content: "Body" }] })],
    ["Breadcrumbs", createElement(Breadcrumbs, { items: [{ id: "1", label: "Home" }] })],
    ["Pagination", createElement(Pagination, { page: 1, totalPages: 5, onPageChange: noop })],
    ["Stepper", createElement(Stepper, { steps: [{ id: "1", label: "Start" }], activeStep: 0 })],
    [
      "CommandPalette",
      createElement(CommandPalette, {
        open: true,
        onOpenChange: noop,
        items: [{ id: "1", label: "Open" }],
      }),
    ],
    [
      "TableOfContents",
      createElement(TableOfContents, { items: [{ id: "s1", label: "Intro", depth: 1 }] }),
    ],
    ["SkipLink", createElement(SkipLink, null)],
    ["BackToTop", createElement(BackToTop, { visible: true, onPress: noop })],
    ["Modal", createElement(Modal, { open: true, onOpenChange: noop, title: "Dialog" }, "Body")],
    [
      "AlertDialog",
      createElement(AlertDialog, {
        open: true,
        onOpenChange: noop,
        title: "Confirm",
        onConfirm: noop,
      }),
    ],
    [
      "BottomSheet",
      createElement(BottomSheet, { open: true, onOpenChange: noop, title: "Sheet" }, "Body"),
    ],
    ["Drawer", createElement(Drawer, { open: true, onOpenChange: noop, title: "Drawer" }, "Body")],
    ["Popover", createElement(Popover, { trigger: "Open", defaultOpen: true }, "Details")],
    ["Tooltip", createElement(Tooltip, { content: "Hint", open: true }, "Target")],
    [
      "DropdownMenu",
      createElement(DropdownMenu, { trigger: "Menu", items: [{ id: "1", label: "Edit" }] }),
    ],
    [
      "ContextMenu",
      createElement(ContextMenu, { trigger: "Area", items: [{ id: "1", label: "Copy" }] }),
    ],
    ["HoverCard", createElement(HoverCard, { trigger: "Profile", content: "Info" })],
    [
      "ActionSheet",
      createElement(ActionSheet, {
        open: true,
        onOpenChange: noop,
        actions: [{ id: "1", label: "Share", onPress: noop }],
      }),
    ],
    [
      "Lightbox",
      createElement(Lightbox, {
        open: true,
        onOpenChange: noop,
        items: [{ src: "https://example.com/a.png", alt: "Photo" }],
      }),
    ],
    ["Toast", createElement(Toast, { title: "Saved", tone: "success" })],
    ["Banner", createElement(Banner, { title: "Offline", tone: "warning" })],
    ["Alert", createElement(Alert, { title: "Notice", description: "Info" })],
    ["Badge", createElement(Badge, { count: 12 })],
    ["Chip", createElement(Chip, { label: "Design" })],
    ["ProgressBar", createElement(ProgressBar, { value: 60 })],
    ["ProgressRing", createElement(ProgressRing, { value: 75 })],
    ["Spinner", createElement(Spinner, null)],
    ["Skeleton", createElement(Skeleton, { variant: "text", lines: 2 })],
    ["EmptyState", createElement(EmptyState, { title: "No items" })],
    [
      "Coachmark",
      createElement(Coachmark, {
        open: true,
        steps: [{ title: "Step 1", description: "Start here" }],
      }),
    ],
    ["Card", createElement(Card, { header: "Title" }, "Body")],
    [
      "List",
      createElement(List<{ readonly id: string; readonly label: string }>, {
        items: [{ id: "1", label: "Row" }],
        itemHeight: 40,
        viewportHeight: 120,
        renderItem: (item) => createElement(Text, null, item.label),
      }),
    ],
    ["SwipeableRow", createElement(SwipeableRow, null, "Row")],
    [
      "DataTable",
      createElement(DataTable<{ readonly id: string; readonly name: string }>, {
        columns: [{ id: "name", header: "Name" }],
        rows: [{ id: "1", name: "Voloux" }],
        getRowId: (row) => row.id,
      }),
    ],
    ["FilterBar", createElement(FilterBar, { facets: [], activeFilters: [], onChange: noop })],
    ["TreeView", createElement(TreeView, { nodes: [{ id: "root", label: "Root" }] })],
    ["Accordion", createElement(Accordion, { items: [{ id: "a", title: "Q", content: "A" }] })],
    ["Collapsible", createElement(Collapsible, { trigger: "More" }, "Body")],
    ["Carousel", createElement(Carousel, { slides: [{ id: "1", content: "Slide 1" }] })],
    ["Timeline", createElement(Timeline, { items: [{ id: "1", title: "Created" }] })],
    [
      "KeyValueList",
      createElement(KeyValueList, { items: [{ key: "v", label: "Version", value: "1.0" }] }),
    ],
    ["StatCard", createElement(StatCard, { label: "Users", value: "1,240" })],
    [
      "KanbanBoard",
      createElement(KanbanBoard, {
        columns: [{ id: "todo", title: "Todo", cards: [{ id: "c1", title: "Ship" }] }],
      }),
    ],
    [
      "SortableList",
      createElement(SortableList, { items: [{ id: "1", label: "First" }], onReorder: noop }),
    ],
    ["Avatar", createElement(Avatar, { name: "Ada Lovelace" })],
    ["AvatarGroup", createElement(AvatarGroup, { items: [{ id: "1", name: "Ada" }] })],
    ["Image", createElement(Image, { src: "https://example.com/a.png", alt: "Sample" })],
    [
      "ImageCropper",
      createElement(ImageCropper, { src: "https://example.com/a.png", alt: "Crop" }),
    ],
    [
      "VideoPlayer",
      createElement(VideoPlayer, { src: "https://example.com/v.mp4", title: "Demo" }),
    ],
    [
      "AudioPlayer",
      createElement(AudioPlayer, {
        src: "https://example.com/a.mp3",
        title: "Track",
        durationSec: 120,
      }),
    ],
    [
      "ChartSuite",
      createElement(ChartSuite, {
        type: "line",
        series: [
          {
            id: "s1",
            label: "Revenue",
            data: [
              { label: "Jan", value: 10, x: 0 },
              { label: "Feb", value: 20, x: 1 },
            ],
          },
        ],
      }),
    ],
    ["QrCode", createElement(QrCode, { value: "https://voloux.dev" })],
    [
      "MapSurface",
      createElement(MapSurface, { center: { lat: 37.77, lng: -122.41 }, markers: [] }),
    ],
    [
      "ChatThread",
      createElement(ChatThread, {
        messages: [
          {
            id: "1",
            senderId: "ada",
            senderName: "Ada",
            body: "Hello",
            timestamp: "10:00",
            isCurrentUser: false,
          },
        ],
      }),
    ],
    ["ChatComposer", createElement(ChatComposer, { onSend: noop })],
    ["StreamingMessage", createElement(StreamingMessage, { content: "Answer ready." })],
    [
      "CommentThread",
      createElement(CommentThread, {
        comments: [{ id: "1", author: "Ada", body: "Nice", timestamp: "1m" }],
      }),
    ],
    ["NotificationCenter", createElement(NotificationCenter, { items: [] })],
    [
      "PricingTable",
      createElement(PricingTable, {
        tiers: [
          {
            id: "pro",
            name: "Pro",
            monthlyPrice: 2000,
            annualPrice: 19_200,
            features: [{ label: "Unlimited" }],
          },
        ],
      }),
    ],
    ["DiffViewer", createElement(DiffViewer, { before: "a\nb", after: "a\nc" })],
  ];
}

/** Controls that are read as one text, so nothing in them can take the focus. */
const WHOLE_CONTROLS = [
  "button",
  ...[
    "button",
    "checkbox",
    "menuitemcheckbox",
    "menuitemradio",
    "meter",
    "option",
    "progressbar",
    "radio",
    "slider",
    "switch",
    "tab",
  ].map((role) => `[role="${role}"]`),
].join(", ");
const SELECTABLE = new Set([
  "columnheader",
  "gridcell",
  "option",
  "row",
  "rowheader",
  "tab",
  "treeitem",
]);

function findAriaProblems(page: Document): string[] {
  const problems: string[] = [];
  const report = (problem: string, node: Element): void => {
    problems.push(`${problem}: ${node.outerHTML.slice(0, 160)}`);
  };
  for (const node of page.querySelectorAll("button, a[href], input, select, textarea")) {
    if (node.parentElement !== null && node.parentElement.closest(WHOLE_CONTROLS) !== null) {
      report("a control inside of another one", node);
    }
  }
  for (const node of page.querySelectorAll("[aria-selected]")) {
    if (!SELECTABLE.has(node.getAttribute("role") ?? "")) {
      report("`aria-selected` without a fitting role", node);
    }
  }
  for (const list of page.querySelectorAll('ol, ul, [role="list"]')) {
    for (const node of list.children) {
      if (node.tagName !== "LI" && node.getAttribute("role") !== "listitem") {
        report("no item of its list", node);
      }
    }
  }
  for (const row of page.querySelectorAll('[role="row"]')) {
    let node = row.parentElement;
    while (node !== null && !node.hasAttribute("role")) {
      if (node.hasAttribute("tabindex")) {
        report("a part without a role that takes the focus between a table and its row", node);
      }
      node = node.parentElement;
    }
  }
  return problems;
}

await describe("@voloux/ui 126-component cross-preset uniformity matrix", async () => {
  await it("contains exactly 126 component folders under packages/ui/src/components/", () => {
    const folders = readdirSync(componentsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    assert.equal(folders.length, 126);
  });

  await it("renders all 126 components via SSR across all 16 presets and both light and dark schemes", () => {
    const samples = buildAllComponentSamples();
    assert.equal(samples.length, 126);

    const schemes: ReadonlyArray<"light" | "dark"> = ["light", "dark"];
    for (const preset of validPresets) {
      for (const scheme of schemes) {
        for (const [name, element] of samples) {
          const html = DomTestController.renderSsr(
            createElement(VolouxProvider, { config: { preset, color: { scheme } } }, element),
          );
          assert.ok(
            html.length > 0,
            `Expected non-empty SSR output for ${name} under ${preset}/${scheme}`,
          );
        }
      }
    }
  });

  await it("mounts representative components in DOM across all 16 presets without error", () => {
    for (const preset of validPresets) {
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { preset } },
          createElement(
            Stack,
            { gap: 2 },
            createElement(Button, null, "Action"),
            createElement(TextField, { placeholder: "Input" }),
            createElement(Card, { header: "Card" }, "Body"),
          ),
        ),
      );
      try {
        assert.ok(tree.html().includes(`data-vx-preset="${preset}"`));
      } finally {
        tree.unmount();
      }
    }
  });

  await it("renders all 126 components in a right-to-left page exactly as with direction rtl", () => {
    const samples = buildAllComponentSamples();
    const renderPage = (direction: "auto" | "ltr" | "rtl"): Map<string, string> => {
      const env = DomTestController.createDomEnv();
      env.document.documentElement.setAttribute("dir", "rtl");
      const container = env.document.createElement("div");
      env.document.body.append(container);
      const root = createRoot(container);
      try {
        act(() => {
          root.render(
            createElement(
              VolouxProvider,
              { config: { layout: { direction } } },
              ...samples.map(([name, element]) =>
                createElement("section", { key: name, id: name }, element),
              ),
            ),
          );
        });
        return new Map(
          samples.map(([name]) => {
            const html = env.document.querySelector(`#${name}`)?.innerHTML ?? "";
            // Generated ids, countdown progress, and the direction attribute itself may differ.
            return [name, html.replaceAll(/_r_[\da-z]+_| dir="\w+"|width: [\d.]+%/g, "")];
          }),
        );
      } finally {
        act(() => {
          root.unmount();
        });
        env.dispose();
      }
    };

    const explicit = renderPage("rtl");
    const detected = renderPage("auto");
    const leftToRight = renderPage("ltr");
    let mirrored = 0;
    for (const [name, html] of explicit) {
      assert.equal(detected.get(name), html, `${name} ignores the direction of the page`);
      mirrored += leftToRight.get(name) === html ? 0 : 1;
    }
    assert.ok(mirrored > 10, "the comparison covers components that mirror their layout");
  });

  await it("gives every button and link a tab index, without which Safari leaves them out", () => {
    let checked = 0;
    for (const [name, element] of buildAllComponentSamples()) {
      const tree = DomTestController.renderWeb(createElement(VolouxProvider, null, element));
      try {
        // Dialogs and pop-ups stand outside of the container.
        const controls = tree.container.ownerDocument.querySelectorAll(
          "button:not([disabled]), a[href]",
        );
        for (const control of controls) {
          assert.ok(
            control.hasAttribute("tabindex"),
            `${name}: ${control.outerHTML.slice(0, 200)}`,
          );
          checked += 1;
        }
      } finally {
        tree.unmount();
      }
    }
    assert.ok(checked > 100, "the samples have many buttons");
  });

  await it("keeps to the rules of ARIA for what stands in what", () => {
    const wrong: string[] = [];
    for (const [name, element] of buildAllComponentSamples()) {
      const tree = DomTestController.renderWeb(createElement(VolouxProvider, null, element));
      try {
        for (const problem of findAriaProblems(tree.container.ownerDocument)) {
          wrong.push(`${name}: ${problem}`);
        }
      } finally {
        tree.unmount();
      }
    }
    assert.deepEqual(wrong, []);
  });

  await it("mounts and rerenders all 126 components under React StrictMode without update loops or style conflicts", () => {
    const samples = buildAllComponentSamples();
    const capturedErrors: string[] = [];
    const originalConsoleError = console.error;
    console.error = (...args: unknown[]): void => {
      capturedErrors.push(args.map(String).join(" "));
    };

    try {
      for (const [name, element] of samples) {
        const beforeCount = capturedErrors.length;
        const tree = DomTestController.renderWeb(
          createElement(
            StrictMode,
            null,
            createElement(
              VolouxProvider,
              {
                config: {
                  preset: "elevated",
                  geometry: { spacingUnit: 4, radiusBase: 10 },
                  surface: { border: { width: 1 } },
                },
              },
              element,
            ),
          ),
        );
        try {
          tree.rerender(
            createElement(
              StrictMode,
              null,
              createElement(
                VolouxProvider,
                {
                  config: {
                    preset: "liquid-glass",
                    geometry: { spacingUnit: 6, radiusBase: 14 },
                    surface: { border: { width: 0 } },
                  },
                },
                element,
              ),
            ),
          );
          tree.rerender(
            createElement(
              StrictMode,
              null,
              createElement(
                VolouxProvider,
                {
                  config: {
                    preset: "brutalist",
                    color: { scheme: "dark" },
                    geometry: { spacingUnit: 4, radiusBase: 0 },
                    surface: { border: { width: 2 } },
                  },
                },
                element,
              ),
            ),
          );
        } finally {
          tree.unmount();
        }
        const reactErrors = capturedErrors
          .slice(beforeCount)
          .filter((msg) =>
            /Maximum update depth|Cannot update a component|getSnapshot|infinite|conflicting property|unique "key" prop/i.test(
              msg,
            ),
          );
        assert.equal(
          reactErrors.length,
          0,
          `Unexpected StrictMode render/style error in ${name}: ${reactErrors.join("\n")}`,
        );
      }
    } finally {
      console.error = originalConsoleError;
    }
  });
});
