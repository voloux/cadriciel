import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { ElectronAdapterContext, RuntimePlatformModel } from "../dist/core/index.js";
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
} from "../dist/index.js";
import { useHaptics } from "../dist/motion/index.electron.js";
import {
  Box,
  BoxController,
  FilePickerPrimitive,
  PlatformDetectorController,
  PressablePrimitive,
  PressablePrimitiveController,
  SafeAreaPrimitive,
  SafeAreaPrimitiveController,
  useClipboard,
} from "../dist/primitives/index.electron.js";
import { VolouxProvider } from "../dist/surface/index.electron.js";

import type { ReactElement } from "react";

import type {
  ElectronAdapter,
  ElectronContextMenuItem,
  ElectronFileDialogOptions,
  ElectronSelectedFile,
} from "../dist/core/index.js";
import type {
  FilePickerPrimitiveProps,
  FilePickerRenderControls,
  PickedFileInfo,
} from "../dist/primitives/index.electron.js";

const testsDir = dirname(fileURLToPath(import.meta.url));
const packageDir = resolve(testsDir, "..");
const componentsDir = resolve(packageDir, "src", "components");

const ELECTRON_FILE_URL = "file:///Applications/Voloux.app/Contents/Resources/index.html";
const ELECTRON_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) VolouxDesktop/1.0.0 Chrome/134.0.0.0 Electron/35.0.0 Safari/537.36";
const ELECTRON_STYLE_NONCE = "vx-electron-nonce";

const noop = (): void => {
  // Intentional no-op callback for component smoke fixtures.
};

function createBaseElectronAdapter(): ElectronAdapter {
  return {
    platform: "darwin",
    openExternal: noop,
    clipboard: { writeText: noop, readText: () => "" },
    openFileDialog: async () => {
      await Promise.resolve();
      return [];
    },
    nativeTheme: {
      shouldUseDarkColors: () => false,
      prefersReducedTransparency: () => false,
      subscribe: () => noop,
    },
    windowControls: {
      isFocused: () => true,
      subscribeFocus: () => noop,
      titleBarInsets: { top: 28, right: 0, bottom: 0, left: 72 },
    },
    contextMenu: {
      showNativeMenu: async () => {
        await Promise.resolve();
        return null;
      },
    },
    haptics: { performFeedback: noop },
  };
}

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

await describe("@voloux/ui Electron compatibility", async () => {
  await it("mounts all 126 components under Electron renderer runtime without error", () => {
    const folders = readdirSync(componentsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    assert.equal(folders.length, 126);

    const samples = buildAllComponentSamples();
    assert.equal(samples.length, 126);

    const electronAdapter = createBaseElectronAdapter();
    const tree = DomTestController.renderElectron(
      createElement(
        VolouxProvider,
        { electronAdapter, styleNonce: ELECTRON_STYLE_NONCE, testID: "electron-root" },
        createElement("div", { "data-testid": "electron-slot" }),
      ),
      { url: ELECTRON_FILE_URL, userAgent: ELECTRON_UA, platform: "MacIntel" },
    );

    try {
      assert.ok(globalThis.navigator.userAgent.includes("Electron/"));
      assert.ok(globalThis.window.location.href.startsWith("file://"));

      for (const [name, element] of samples) {
        tree.rerender(
          createElement(
            VolouxProvider,
            { electronAdapter, styleNonce: ELECTRON_STYLE_NONCE, testID: "electron-root" },
            createElement("div", { "data-testid": `electron-sample-${name}` }, element),
          ),
        );

        const sampleHost = tree.getByTestId(`electron-sample-${name}`);
        const inlineHtml = sampleHost.innerHTML;
        const portalHtml = [...globalThis.document.body.children]
          .filter((child) => child !== tree.container)
          .map((child) => child.innerHTML)
          .join("");
        assert.ok(
          inlineHtml.length > 0 || portalHtml.length > 0,
          `Expected non-empty DOM HTML for ${name} under Electron renderer runtime`,
        );
      }
    } finally {
      tree.unmount();
    }
  });

  await it("Electron VolouxProvider emits platform attributes, CSP style nonces, and reacts to nativeTheme and window focus", () => {
    let darkColors = false;
    let windowFocused = true;
    const themeListeners = new Set<() => void>();
    const focusListeners = new Set<(focused: boolean) => void>();
    let themeUnsubscribes = 0;
    let focusUnsubscribes = 0;

    const electronAdapter: ElectronAdapter = {
      platform: "darwin",
      nativeTheme: {
        shouldUseDarkColors: () => darkColors,
        subscribe: (listener: () => void) => {
          themeListeners.add(listener);
          return (): void => {
            themeListeners.delete(listener);
            themeUnsubscribes += 1;
          };
        },
      },
      windowControls: {
        isFocused: () => windowFocused,
        subscribeFocus: (listener: (focused: boolean) => void) => {
          focusListeners.add(listener);
          return (): void => {
            focusListeners.delete(listener);
            focusUnsubscribes += 1;
          };
        },
      },
    };

    const tree = DomTestController.renderElectron(
      createElement(
        VolouxProvider,
        {
          config: { color: { scheme: "system" } },
          electronAdapter,
          injectGlobalCss: true,
          styleNonce: ELECTRON_STYLE_NONCE,
          testID: "provider-root",
        },
        createElement("span", null, "Electron App"),
      ),
      { url: ELECTRON_FILE_URL, userAgent: ELECTRON_UA },
    );

    try {
      const root = tree.getByTestId("provider-root");
      assert.equal(root.getAttribute("data-vx-platform"), "electron");
      assert.equal(root.getAttribute("data-vx-window-focused"), "true");
      assert.equal(root.getAttribute("data-vx-scheme"), "light");

      const styleTags = tree.queryAll("style");
      assert.equal(styleTags.length, 2);
      for (const styleTag of styleTags) {
        assert.equal(styleTag.getAttribute("nonce"), ELECTRON_STYLE_NONCE);
      }

      act(() => {
        darkColors = true;
        for (const listener of themeListeners) {
          listener();
        }
      });
      assert.equal(root.getAttribute("data-vx-scheme"), "dark");

      act(() => {
        darkColors = false;
        for (const listener of themeListeners) {
          listener();
        }
      });
      assert.equal(root.getAttribute("data-vx-scheme"), "light");

      act(() => {
        windowFocused = false;
        for (const listener of focusListeners) {
          listener(false);
        }
      });
      assert.equal(root.getAttribute("data-vx-window-focused"), "false");

      act(() => {
        windowFocused = true;
        for (const listener of focusListeners) {
          listener(true);
        }
      });
      assert.equal(root.getAttribute("data-vx-window-focused"), "true");
    } finally {
      tree.unmount();
    }

    assert.ok(themeUnsubscribes > 0);
    assert.ok(focusUnsubscribes > 0);
  });

  await it("Electron Box, TopAppBar, Sidebar, and SafeAreaPrimitive apply drag regions and titlebar insets", () => {
    assert.deepEqual(BoxController.mergeDesktopDragRegion({ padding: 8 }, "drag"), {
      padding: 8,
      WebkitAppRegion: "drag",
    });

    const boxSsr = DomTestController.renderSsr(
      createElement(Box, { desktopDragRegion: "drag", testId: "drag-box" }, "Drag Header"),
    );
    assert.ok(boxSsr.includes("-webkit-app-region:drag"));

    const titleBarInsets = { top: 28, right: 0, bottom: 0, left: 72 };
    const safeStyle = SafeAreaPrimitiveController.resolveElectronStyle(
      ["top", "right", "bottom", "left"],
      titleBarInsets,
      undefined,
    );
    assert.equal(
      safeStyle.paddingTop,
      "max(28px, env(titlebar-area-height, 0px), env(safe-area-inset-top, 0px))",
    );
    assert.equal(
      safeStyle.paddingLeft,
      "max(72px, env(titlebar-area-x, 0px), env(safe-area-inset-left, 0px))",
    );

    const adapter: ElectronAdapter = {
      platform: "darwin",
      windowControls: { isFocused: () => true, titleBarInsets },
    };

    const safeAreaSsr = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { electronAdapter: adapter },
        createElement(SafeAreaPrimitive, { testId: "electron-safe-area" }, "Content"),
      ),
    );
    assert.ok(
      safeAreaSsr.includes(
        "padding-top:max(28px, env(titlebar-area-height, 0px), env(safe-area-inset-top, 0px))",
      ),
    );
    assert.ok(
      safeAreaSsr.includes(
        "padding-left:max(72px, env(titlebar-area-x, 0px), env(safe-area-inset-left, 0px))",
      ),
    );

    const tree = DomTestController.renderElectron(
      createElement(
        VolouxProvider,
        { electronAdapter: adapter },
        createElement(Box, { desktopDragRegion: "drag", testId: "drag-box" }, "Drag Header"),
        createElement(TopAppBar, {
          title: "Workspace",
          desktopDragRegion: "drag",
          testId: "electron-top-bar",
        }),
        createElement(Sidebar, {
          sections: [{ id: "nav", title: "Nav", items: [{ id: "home", label: "Home" }] }],
          activeId: "home",
          desktopDragRegion: "drag",
          testId: "electron-sidebar",
        }),
        createElement(SafeAreaPrimitive, { testId: "electron-safe-area" }, "Inset Content"),
      ),
    );

    try {
      assert.equal(tree.getByTestId("drag-box").textContent, "Drag Header");
      assert.equal(tree.getByTestId("electron-top-bar").tagName, "HEADER");
      assert.equal(tree.getByTestId("electron-sidebar").tagName, "ASIDE");
      assert.equal(tree.getByTestId("electron-safe-area").textContent, "Inset Content");
    } finally {
      tree.unmount();
    }

    // Verify TopAppBar and Sidebar forward desktopDragRegion="drag" to root containers under the
    // Electron export condition where @voloux/ui/primitives resolves to index.electron.js.
    const electronConditionOutput = execFileSync(
      process.execPath,
      [
        "--conditions=electron",
        "--input-type=module",
        "-e",
        [
          'import { createElement } from "react";',
          'import { DomTestController } from "@voloux/test-utils";',
          'import { TopAppBar, Sidebar, VolouxProvider } from "@voloux/ui";',
          "const topHtml = DomTestController.renderSsr(",
          '  createElement(VolouxProvider, null, createElement(TopAppBar, { title: "App", desktopDragRegion: "drag", testId: "top" }))',
          ");",
          "const sideHtml = DomTestController.renderSsr(",
          '  createElement(VolouxProvider, null, createElement(Sidebar, { sections: [{ id: "s", items: [{ id: "i", label: "I" }] }], desktopDragRegion: "drag", testId: "side" }))',
          ");",
          'const topHeader = topHtml.match(/<header[^>]*data-testid="top"[^>]*>/)?.[0] ?? "";',
          'const sideAside = sideHtml.match(/<aside[^>]*data-testid="side"[^>]*>/)?.[0] ?? "";',
          'console.log(JSON.stringify({ topDrag: topHeader.includes("-webkit-app-region:drag"), sideDrag: sideAside.includes("-webkit-app-region:drag") }));',
        ].join("\n"),
      ],
      { cwd: packageDir, encoding: "utf8" },
    );

    const parsed: unknown = JSON.parse(electronConditionOutput.trim());
    assert.deepEqual(parsed, { topDrag: true, sideDrag: true });
  });

  await it("Electron PressablePrimitive intercepts external links via openExternal and applies no-drag style", () => {
    const openedUrls: string[] = [];
    const adapter: ElectronAdapter = {
      platform: "darwin",
      openExternal: (url: string) => {
        openedUrls.push(url);
      },
    };

    assert.deepEqual(PressablePrimitiveController.resolveElectronStyle(undefined), {
      WebkitAppRegion: "no-drag",
    });

    const linkSsr = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { electronAdapter: adapter },
        createElement(
          PressablePrimitive,
          { href: "https://voloux.dev", target: "_blank", testId: "ext-link" },
          "Open Docs",
        ),
      ),
    );
    assert.ok(linkSsr.includes("-webkit-app-region:no-drag"));

    const tree = DomTestController.renderElectron(
      createElement(
        VolouxProvider,
        { electronAdapter: adapter },
        createElement(
          PressablePrimitive,
          { href: "https://voloux.dev", target: "_blank", testId: "ext-link" },
          "Open Docs",
        ),
      ),
      { url: ELECTRON_FILE_URL, userAgent: ELECTRON_UA },
    );

    try {
      const anchor = tree.getByTestId("ext-link");
      assert.equal(anchor.tagName, "A");
      assert.equal(anchor.getAttribute("href"), "https://voloux.dev");
      assert.equal(anchor.getAttribute("target"), "_blank");

      let defaultPrevented = false;
      act(() => {
        const clickEvent = new MouseEvent("click", { bubbles: true, cancelable: true });
        anchor.dispatchEvent(clickEvent);
        defaultPrevented = clickEvent.defaultPrevented;
      });

      assert.equal(defaultPrevented, true);
      assert.deepEqual(openedUrls, ["https://voloux.dev"]);
    } finally {
      tree.unmount();
    }
  });

  await it("Electron useClipboard routes copy through electronAdapter.clipboard.writeText under file:// origin", async () => {
    const written: string[] = [];
    const clipboardRef: { copy: ((text: string) => Promise<boolean>) | null; copied: boolean } = {
      copy: null,
      copied: false,
    };

    const adapter: ElectronAdapter = {
      platform: "darwin",
      clipboard: {
        writeText: (text: string) => {
          written.push(text);
        },
      },
    };

    function useClipboardHarness(): ReactElement {
      const { copied, copy } = useClipboard(500);
      clipboardRef.copy = copy;
      clipboardRef.copied = copied;
      return createElement("span", { "data-testid": "clip-state" }, copied ? "copied" : "idle");
    }

    const tree = DomTestController.renderElectron(
      createElement(
        VolouxProvider,
        { electronAdapter: adapter },
        createElement(useClipboardHarness),
      ),
      { url: ELECTRON_FILE_URL, userAgent: ELECTRON_UA },
    );

    try {
      Object.defineProperty(globalThis.navigator, "clipboard", {
        configurable: true,
        value: undefined,
      });
      assert.equal(Reflect.get(globalThis.navigator, "clipboard"), undefined);
      assert.ok(globalThis.window.location.href.startsWith("file://"));

      let copyResult = false;
      await act(async () => {
        const invokeCopy = clipboardRef.copy;
        if (invokeCopy === null) {
          assert.fail("Expected useClipboard copy handle to be initialized");
        }
        copyResult = await invokeCopy("secret");
      });

      assert.equal(copyResult, true);
      assert.deepEqual(written, ["secret"]);
      assert.equal(clipboardRef.copied, true);
      assert.equal(tree.getByTestId("clip-state").textContent, "copied");
    } finally {
      tree.unmount();
    }
  });

  await it("Electron FilePickerPrimitive opens native dialog and forwards files with native path", async () => {
    const dialogCalls: ElectronFileDialogOptions[] = [];
    const selectedBatches: Array<readonly PickedFileInfo[]> = [];

    const mockSelectedFiles: readonly ElectronSelectedFile[] = [
      {
        name: "brand-spec.fig",
        size: 8192,
        type: "application/octet-stream",
        path: "/Users/ada/Projects/brand-spec.fig",
      },
    ];

    const adapter: ElectronAdapter = {
      platform: "darwin",
      openFileDialog: async (options: ElectronFileDialogOptions) => {
        dialogCalls.push(options);
        await Promise.resolve();
        return mockSelectedFiles;
      },
    };

    const filePickerProps: FilePickerPrimitiveProps = {
      accept: ".fig,.png",
      multiple: true,
      onFilesSelected: (files: readonly PickedFileInfo[]) => {
        selectedBatches.push(files);
      },
      children: ({ openPicker }: FilePickerRenderControls) =>
        createElement(
          "button",
          { type: "button", "data-testid": "open-native-picker", onClick: openPicker },
          "Choose Files",
        ),
    };

    const tree = DomTestController.renderElectron(
      createElement(
        VolouxProvider,
        { electronAdapter: adapter },
        createElement(FilePickerPrimitive, filePickerProps),
      ),
      { url: ELECTRON_FILE_URL, userAgent: ELECTRON_UA },
    );

    try {
      const button = tree.getByTestId("open-native-picker");
      await act(async () => {
        button.click();
        await Promise.resolve();
      });

      assert.deepEqual(dialogCalls, [{ accept: ".fig,.png", multiple: true }]);
      assert.equal(selectedBatches.length, 1);
      const firstBatch = selectedBatches[0];
      assert.ok(firstBatch !== undefined);
      const firstFile = firstBatch[0];
      assert.ok(firstFile !== undefined);
      assert.equal(firstFile.name, "brand-spec.fig");
      assert.equal(firstFile.path, "/Users/ada/Projects/brand-spec.fig");
    } finally {
      tree.unmount();
    }
  });

  await it("Electron useHaptics delegates haptic triggers to electronAdapter.haptics.performFeedback", () => {
    const hapticEvents: string[] = [];
    const hapticsRef: {
      trigger: ((event: "selection" | "impactMedium" | "success") => void) | null;
    } = { trigger: null };

    const adapter: ElectronAdapter = {
      platform: "darwin",
      haptics: {
        performFeedback: (event: string) => {
          hapticEvents.push(event);
        },
      },
    };

    function useHapticsHarness(): ReactElement {
      const haptics = useHaptics("standard");
      hapticsRef.trigger = (event) => {
        haptics.trigger(event);
      };
      return createElement("span", { "data-testid": "haptics-ready" }, "ready");
    }

    const tree = DomTestController.renderElectron(
      createElement(VolouxProvider, { electronAdapter: adapter }, createElement(useHapticsHarness)),
      { url: ELECTRON_FILE_URL, userAgent: ELECTRON_UA },
    );

    try {
      const invokeHaptic = hapticsRef.trigger;
      if (invokeHaptic === null) {
        assert.fail("Expected useHaptics trigger callback to be initialized");
      }
      act(() => {
        invokeHaptic("impactMedium");
        invokeHaptic("success");
      });

      assert.deepEqual(hapticEvents, ["impactMedium", "success"]);
    } finally {
      tree.unmount();
    }
  });

  await it("Electron PlatformDetectorController and RuntimePlatformModel detect electron and resolve isApplePlatform from adapter platform", () => {
    assert.equal(PlatformDetectorController.getPlatformKind(), "electron");
    assert.equal(new PlatformDetectorController().getPlatformKind(), "electron");

    const darwinModel = new RuntimePlatformModel({ adapter: { platform: "darwin" } });
    assert.equal(darwinModel.getState().platformKind, "electron");
    assert.equal(darwinModel.getState().osFamily, "macos");
    assert.equal(darwinModel.getState().isApplePlatform, true);

    const win32Model = new RuntimePlatformModel({ adapter: { platform: "win32" } });
    assert.equal(win32Model.getState().platformKind, "electron");
    assert.equal(win32Model.getState().osFamily, "windows");
    assert.equal(win32Model.getState().isApplePlatform, false);

    const darwinEnv = DomTestController.createElectronDomEnv({
      url: ELECTRON_FILE_URL,
      userAgent: ELECTRON_UA,
      platform: "Win32",
      electronBridge: { platform: "darwin" },
    });
    try {
      assert.equal(RuntimePlatformModel.detectPlatformKind(null), "electron");
      assert.equal(PlatformDetectorController.isApplePlatform(), true);
      assert.equal(new PlatformDetectorController().isApplePlatform(), true);
    } finally {
      darwinEnv.dispose();
    }

    const winEnv = DomTestController.createElectronDomEnv({
      url: ELECTRON_FILE_URL,
      userAgent: ELECTRON_UA,
      platform: "MacIntel",
      electronBridge: { platform: "win32" },
    });
    try {
      assert.equal(RuntimePlatformModel.detectPlatformKind(null), "electron");
      assert.equal(PlatformDetectorController.isApplePlatform(), false);
      assert.equal(new PlatformDetectorController().isApplePlatform(), false);
    } finally {
      winEnv.dispose();
    }
  });

  await it("Electron ContextMenu delegates to electronAdapter.contextMenu.showNativeMenu when useNativeMenu is enabled", async () => {
    const menuCalls: Array<{
      readonly items: readonly ElectronContextMenuItem[];
      readonly position: { readonly x: number; readonly y: number } | undefined;
    }> = [];
    const selectedIds: string[] = [];
    let copyItemCallbackCount = 0;

    const adapter: ElectronAdapter = {
      platform: "darwin",
      contextMenu: {
        showNativeMenu: async (items, position) => {
          menuCalls.push({ items, position });
          await Promise.resolve();
          return "copy";
        },
      },
    };

    const tree = DomTestController.renderElectron(
      createElement(
        VolouxProvider,
        null,
        createElement(
          ElectronAdapterContext,
          { value: adapter },
          createElement(ContextMenu, {
            testId: "electron-context-menu",
            trigger: createElement("span", null, "Right click target"),
            useNativeMenu: true,
            items: [
              {
                id: "copy",
                label: "Copy",
                shortcut: "⌘C",
                onSelect: () => {
                  copyItemCallbackCount += 1;
                },
              },
              { id: "sep-1", type: "separator" },
              { id: "delete", label: "Delete", tone: "danger" },
            ],
            onSelect: (id: string) => {
              selectedIds.push(id);
            },
          }),
        ),
      ),
      { url: ELECTRON_FILE_URL, userAgent: ELECTRON_UA },
    );

    try {
      const trigger = tree.getByTestId("electron-context-menu-trigger");
      let defaultPrevented = false;

      await act(async () => {
        const event = new MouseEvent("contextmenu", {
          bubbles: true,
          cancelable: true,
          clientX: 120,
          clientY: 240,
        });
        trigger.dispatchEvent(event);
        defaultPrevented = event.defaultPrevented;
        await Promise.resolve();
      });

      assert.equal(defaultPrevented, true);
      assert.equal(tree.query('[data-testid="electron-context-menu-menu"]'), null);
      assert.equal(menuCalls.length, 1);
      const firstCall = menuCalls[0];
      assert.ok(firstCall !== undefined);
      assert.deepEqual(firstCall.position, { x: 120, y: 240 });
      assert.equal(firstCall.items.length, 3);
      const firstItem = firstCall.items[0];
      const secondItem = firstCall.items[1];
      assert.ok(firstItem !== undefined);
      assert.ok(secondItem !== undefined);
      assert.equal(firstItem.id, "copy");
      assert.equal(firstItem.label, "Copy");
      assert.equal(secondItem.separator, true);
      assert.equal(copyItemCallbackCount, 1);
      assert.deepEqual(selectedIds, ["copy"]);
    } finally {
      tree.unmount();
    }
  });
});
