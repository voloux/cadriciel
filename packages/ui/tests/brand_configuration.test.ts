import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { Fragment, act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { ConfigController, validPresets } from "../dist/config/index.js";
import {
  Accordion,
  ActionBar,
  Alert,
  AlertDialog,
  AudioPlayer,
  Banner,
  BottomSheet,
  BottomTabBar,
  Breadcrumbs,
  Button,
  Calendar,
  Card,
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
  CurrencyInput,
  DataTable,
  DatePicker,
  DiffViewer,
  Drawer,
  DropdownMenu,
  DurationPicker,
  EmptyState,
  FilterBar,
  FormField,
  Heading,
  KeyValueList,
  Link,
  List,
  MapSurface,
  MarkdownInput,
  Modal,
  MultiSelect,
  NavigationRail,
  NotificationCenter,
  NumberInput,
  PasswordInput,
  PhoneInput,
  PinPad,
  Popover,
  PricingTable,
  ProgressBar,
  ProgressRing,
  RadioGroup,
  RangeSlider,
  Rating,
  ReactionPicker,
  RichTextEditor,
  ScheduleView,
  SearchInput,
  SegmentedControl,
  Select,
  Sidebar,
  SignaturePad,
  Slider,
  StatCard,
  StreamingMessage,
  Switch,
  TableOfContents,
  Tabs,
  TagInput,
  Text,
  TextArea,
  TextField,
  Timeline,
  TimePicker,
  Toast,
  TopAppBar,
  TreeView,
  VolouxProvider,
} from "../dist/index.js";
import {
  ColorSpaceController,
  ContrastGuardModel,
  TokenCompilerController,
} from "../dist/tokens/index.js";

import type { ReactElement } from "react";

import type { PartialVolouxConfig } from "@voloux/ui/config";

const noop = (): void => {};
const FILTERS = { facets: [], activeFilters: [], onChange: noop };

/** Renders under a brand configuration and hands over the page, portaled overlays included. */
function withBrand(
  config: PartialVolouxConfig,
  element: ReactElement,
  inspect: (page: HTMLElement) => void,
): void {
  const tree = DomTestController.renderWeb(createElement(VolouxProvider, { config }, element));
  try {
    inspect(tree.container.ownerDocument.body);
  } finally {
    tree.unmount();
  }
}

function findByText(page: HTMLElement, text: string): HTMLElement {
  const match = [...page.querySelectorAll<HTMLElement>("*")].findLast(
    (element) => element.textContent === text,
  );
  assert.ok(match !== undefined, `"${text}" is rendered`);
  return match;
}

const pixels = (element: Element | null, property: string): number => {
  assert.ok(element instanceof globalThis.HTMLElement);
  return Number.parseFloat(element.style.getPropertyValue(property));
};

/** Corner radius of the first row in a dropdown whose panel has the given radius. */
function rowRadius(radius: string, selector: string, element: ReactElement): string {
  let found = "";
  const tokens = { popoverRadius: radius, modalRadius: radius };
  withBrand({ defaults: { tokens } }, element, (page) => {
    if (page.querySelector(selector) === null) {
      act(() => {
        page.querySelector<HTMLElement>("button")?.click();
      });
    }
    const row = page.querySelector<HTMLElement>(selector);
    assert.ok(row !== null, `${selector} is rendered`);
    found = row.style.borderRadius;
  });
  return found;
}

/** Style value set on the element or on the closest ancestor that sets it. */
function inheritedStyle(element: HTMLElement, property: string): string {
  let current: HTMLElement | null = element;
  while (current !== null) {
    const value = current.style.getPropertyValue(property);
    if (value !== "" && value !== "inherit") {
      return value;
    }
    current = current.parentElement;
  }
  return "";
}

/** Largest corner radius of the box closest to the element, the element included. */
function closestRadius(element: HTMLElement): number {
  let current: HTMLElement | null = element;
  while (current !== null) {
    const { style } = current;
    const radii = [
      style.borderRadius,
      ...["start-start", "start-end", "end-end", "end-start"].map((corner) =>
        style.getPropertyValue(`border-${corner}-radius`),
      ),
    ]
      .map((radius) => Number.parseFloat(radius))
      .filter((radius) => radius > 0);
    if (radii.length > 0) {
      return Math.max(...radii);
    }
    current = current.parentElement;
  }
  return 0;
}

/**
 * Whether a label has the line of its box to itself. In a plain box it shares the line with the
 * larger text size of the page and ends up below the middle.
 */
function hasOwnLine(label: HTMLElement): boolean {
  return (
    ["flex", "inline-flex"].includes(label.parentElement?.style.display ?? "") &&
    label.style.lineHeight.endsWith("px")
  );
}

/** Corner radius of the element, or of the closest ancestor that sets one. */
function cornersOf(element: HTMLElement): string {
  return Number.parseFloat(inheritedStyle(element, "border-radius")).toString();
}

/** The color a `var(--name, fallback)` style ends up with. Other colors stay as they are. */
function resolveColor(element: HTMLElement, color: string): string {
  const match = /^var\((--[\w-]+), (.+)\)$/u.exec(color);
  if (match === null) {
    return color;
  }
  const inherited = inheritedStyle(element, match[1] ?? "");
  return inherited === "" ? (match[2] ?? "") : inherited;
}

/** The element's own fill, or `undefined` when it paints none. */
function ownFill(element: HTMLElement): string | undefined {
  const fill = resolveColor(element, element.style.backgroundColor);
  return ["", "transparent", "inherit"].includes(fill) ? undefined : fill;
}

/** The color painted behind an element: its own fill over the fills of its ancestors. */
function paintedBackground(element: HTMLElement): string {
  const layers: string[] = [];
  let current: HTMLElement | null = element;
  while (current !== null) {
    const fill = ownFill(current);
    if (fill !== undefined) {
      layers.push(fill);
    }
    current = current.parentElement;
  }
  return layers.reduceRight(
    (below, layer) => ColorSpaceController.compositeOver(layer, below),
    "#ffffff",
  );
}

/** Texts whose color does not reach the standard contrast against what is painted behind them. */
function findUnreadableTexts(root: HTMLElement): readonly string[] {
  const guard = new ContrastGuardModel("standard");
  return [...root.querySelectorAll<HTMLElement>("*")].flatMap((element) => {
    const isField = element.matches("input, textarea");
    const hasText = [...element.childNodes].some(
      (node) => node.nodeType === 3 && (node.textContent ?? "").trim() !== "",
    );
    if (!isField && !hasText) {
      return [];
    }
    const background = paintedBackground(element);
    const inks = [
      inheritedStyle(element, "color"),
      ...(isField ? [inheritedStyle(element, "--vx-fg-muted")] : []),
    ];
    return inks
      .filter((ink) => ink !== "" && !guard.passes(ink, background, "text"))
      .map((ink) => `${isField ? element.tagName : element.textContent} ${ink} on ${background}`);
  });
}

/** Every width a border has on the page of a brand with borders of 3px. */
function lineWidths(element: ReactElement): ReadonlySet<number> {
  const widths = new Set<number>();
  withBrand({ surface: { border: { width: 3 } } }, element, (page) => {
    for (const { style } of page.querySelectorAll<HTMLElement>("*")) {
      for (const side of ["", "-top", "-right", "-bottom", "-left"]) {
        const width = Number.parseFloat(style.getPropertyValue(`border${side}-width`));
        if (width > 0) {
          widths.add(width);
        }
      }
    }
  });
  return widths;
}

/** The width a control has on its own: a line without height that gives in to less room. */
function readOwnWidth(baseSize: number, element: ReactElement): number | undefined {
  let width: number | undefined;
  withBrand({ typography: { baseSize } }, element, (page) => {
    const line = [...page.querySelectorAll<HTMLElement>("[aria-hidden]")].find(
      (node) => node.style.height === "0px" && node.style.gridTemplateColumns !== "",
    );
    width = Number(/^minmax\(0, (\d+)px\)$/u.exec(line?.style.gridTemplateColumns ?? "")?.[1]);
  });
  return width;
}

await describe("@voloux/ui brand configuration", async () => {
  await it("uses the heading role for every title", () => {
    const plan = {
      id: "pro",
      name: "Plan title",
      monthlyPrice: 2000,
      annualPrice: 19_200,
      features: [],
    };
    const titles: ReadonlyArray<readonly [string, ReactElement]> = [
      ["Heading title", createElement(Heading, { level: 2 }, "Heading title")],
      ["Modal title", createElement(Modal, { open: true, title: "Modal title" }, "Body")],
      ["Drawer title", createElement(Drawer, { open: true, title: "Drawer title" }, "Body")],
      ["Sheet title", createElement(BottomSheet, { open: true, title: "Sheet title" }, "Body")],
      [
        "Alert title",
        createElement(AlertDialog, { open: true, title: "Alert title", onConfirm: noop }),
      ],
      [
        "Tour title",
        createElement(Coachmark, {
          open: true,
          steps: [{ id: "1", title: "Tour title", description: "Body" }],
        }),
      ],
      ["Empty title", createElement(EmptyState, { title: "Empty title" })],
      ["Bar title", createElement(TopAppBar, { title: "Bar title" })],
      ["Inbox title", createElement(NotificationCenter, { title: "Inbox title", items: [] })],
      ["Plan title", createElement(PricingTable, { tiers: [plan] })],
      ["Chart title", createElement(ChartSuite, { type: "bar", title: "Chart title", series: [] })],
    ];
    const config: PartialVolouxConfig = {
      typographyScale: {
        fontFamily: { serif: ["Fraunces"] },
        roles: { heading: "serif" },
        headingTransform: "uppercase",
        headingLetterSpacing: 0.05,
      },
    };
    for (const [text, element] of titles) {
      withBrand(config, element, (page) => {
        const title = findByText(page, text);
        assert.equal(inheritedStyle(title, "font-family"), "Fraunces", text);
        assert.equal(inheritedStyle(title, "text-transform"), "uppercase", text);
        assert.equal(inheritedStyle(title, "letter-spacing"), "0.05em", text);
      });
    }
  });

  await it("rounds dialogs, menus, and popovers by their configured radii", () => {
    const config: PartialVolouxConfig = {
      defaults: { tokens: { modalRadius: "3px", popoverRadius: "5px" } },
    };
    const panels: ReadonlyArray<readonly [string, number, ReactElement]> = [
      ["Modal", 3, createElement(Modal, { open: true, title: "Title" }, "Body")],
      ["AlertDialog", 3, createElement(AlertDialog, { open: true, title: "T", onConfirm: noop })],
      [
        "CommandPalette",
        3,
        createElement(CommandPalette, { open: true, items: [{ id: "1", label: "Open" }] }),
      ],
      ["Popover", 5, createElement(Popover, { open: true, trigger: "Open" }, "Body")],
      [
        "DropdownMenu",
        5,
        createElement(DropdownMenu, {
          open: true,
          trigger: "Open",
          items: [{ id: "1", label: "Rename" }],
        }),
      ],
      [
        "Coachmark",
        5,
        createElement(Coachmark, {
          open: true,
          steps: [{ id: "1", title: "Step", description: "Body" }],
        }),
      ],
    ];
    for (const [name, radius, element] of panels) {
      withBrand(config, element, (page) => {
        assert.ok(
          page.querySelector(`[data-vx-radius="${String(radius)}"]`) !== null,
          `${name} uses a ${String(radius)}px radius`,
        );
      });
    }
  });

  await it("fades every disabled control to the configured opacity once", () => {
    const options = [
      { value: "a", label: "Alpha" },
      { value: "b", label: "Beta" },
    ];
    const reactions = [{ id: "up", emoji: "👍", label: "Like", count: 1 }];
    const disabled = true;
    const controls: ReadonlyArray<readonly [string, ReactElement]> = [
      ["Button", createElement(Button, { disabled }, "Save")],
      ["ChatComposer", createElement(ChatComposer, { disabled })],
      ["Checkbox", createElement(Checkbox, { disabled, label: "Accept" })],
      ["CheckboxGroup", createElement(CheckboxGroup, { disabled, options })],
      ["Chip", createElement(Chip, { disabled, label: "Tag", onPress: noop })],
      ["ColorPicker", createElement(ColorPicker, { disabled })],
      ["Combobox", createElement(Combobox, { disabled, options })],
      ["Link", createElement(Link, { disabled, href: "/docs" }, "Docs")],
      ["MarkdownInput", createElement(MarkdownInput, { disabled })],
      ["MultiSelect", createElement(MultiSelect, { disabled, options })],
      ["NumberInput", createElement(NumberInput, { disabled, defaultValue: 1 })],
      ["RadioGroup", createElement(RadioGroup, { disabled, options })],
      ["RadioGroup cards", createElement(RadioGroup, { disabled, options, variant: "card" })],
      ["RangeSlider", createElement(RangeSlider, { disabled, defaultValue: [20, 80] })],
      ["ReactionPicker", createElement(ReactionPicker, { disabled, reactions })],
      ["RichTextEditor", createElement(RichTextEditor, { disabled })],
      ["SegmentedControl", createElement(SegmentedControl, { disabled, options })],
      ["Select", createElement(Select, { disabled, options })],
      ["SignaturePad", createElement(SignaturePad, { disabled })],
      ["Slider", createElement(Slider, { disabled, defaultValue: 50 })],
      ["Switch", createElement(Switch, { disabled, label: "Dark mode" })],
      ["TextField", createElement(TextField, { disabled, placeholder: "Name" })],
      ["TimePicker", createElement(TimePicker, { disabled })],
    ];
    for (const [name, element] of controls) {
      withBrand({ interaction: { disabledOpacity: 0.37 } }, element, (page) => {
        // Fully transparent parts, such as the dot of an unselected radio, are hidden on purpose.
        const faded = [...page.querySelectorAll<HTMLElement>("*")].filter(
          (item) => Number(item.style.opacity) > 0 && Number(item.style.opacity) < 1,
        );
        assert.ok(faded.length > 0, `${name} looks disabled`);
        for (const item of faded) {
          assert.equal(item.style.opacity, "0.37", name);
          assert.ok(
            !faded.some((other) => other !== item && other.contains(item)),
            `${name} fades once`,
          );
        }
      });
    }
  });

  await it("shapes chips and styles links from the component defaults", () => {
    const page = createElement(
      Fragment,
      null,
      createElement(Chip, { label: "Tag", testId: "chip", onPress: noop, onRemove: noop }),
      createElement(Link, { href: "/a", testId: "default-link" }, "Default"),
      createElement(
        Link,
        { href: "/b", testId: "own-link", tone: "danger", underline: "none" },
        "Own",
      ),
    );
    const config: PartialVolouxConfig = {
      defaults: { chip: { shape: "sharp" }, link: { tone: "neutral", underline: "always" } },
    };
    withBrand(config, page, (body) => {
      assert.ok(body.querySelector('[data-testid="chip"] [data-vx-radius="0"]') !== null);

      const link = body.querySelector<HTMLElement>('[data-testid="default-link"]');
      const ownLink = body.querySelector<HTMLElement>('[data-testid="own-link"]');
      assert.ok(link !== null && ownLink !== null);
      assert.equal(link.style.textDecoration.includes("underline"), true);
      assert.equal(ownLink.style.textDecoration.includes("underline"), false);
      assert.notEqual(link.style.color, ownLink.style.color);
    });
  });

  await it("gives the actions inside components the shape of the brand's buttons", () => {
    const config: PartialVolouxConfig = { defaults: { button: { shape: "pill" } } };
    const element = createElement(Toast, { title: "Saved", actionLabel: "Undo", onAction: noop });
    withBrand(config, element, (page) => {
      const action = findByText(page, "Undo").closest("button");
      assert.ok(action !== null);
      assert.ok(Number.parseFloat(action.style.borderRadius) > 100);
    });
  });

  await it("keeps everything on configured field and card colors readable", () => {
    const options = [
      { value: "a", label: "Alpha" },
      { value: "b", label: "Beta" },
    ];
    const field = { placeholder: "Placeholder", testId: "subject" };
    const subjects: ReadonlyArray<readonly [string, ReactElement]> = [
      ["Card", createElement(Card, { testId: "subject" }, createElement(Heading, null, "Title"))],
      ["ColorPicker", createElement(ColorPicker, { testId: "subject" })],
      ["Combobox", createElement(Combobox, { ...field, options })],
      ["CurrencyInput", createElement(CurrencyInput, { ...field, currency: "USD" })],
      ["DatePicker", createElement(DatePicker, field)],
      ["MarkdownInput", createElement(MarkdownInput, { ...field, defaultValue: "**Bold** text" })],
      ["MultiSelect", createElement(MultiSelect, { ...field, options, defaultValue: ["a"] })],
      ["NumberInput", createElement(NumberInput, { ...field, defaultValue: 4 })],
      ["PasswordInput", createElement(PasswordInput, field)],
      ["PhoneInput", createElement(PhoneInput, field)],
      ["SearchInput", createElement(SearchInput, field)],
      ["Select", createElement(Select, { ...field, options })],
      ["SignaturePad", createElement(SignaturePad, { testId: "subject" })],
      ["TagInput", createElement(TagInput, { ...field, defaultTags: ["one", "two"] })],
      ["TextArea", createElement(TextArea, field)],
      ["TextField", createElement(TextField, { ...field, prefix: "https://", suffix: ".com" })],
    ];
    for (const [scheme, fill] of [
      ["light", "#1E293B"],
      ["dark", "#FFF7CC"],
      ["light", "#7C3AED"],
      ["dark", "#FFE600"],
    ] as const) {
      const expected = ColorSpaceController.compositeOver(fill, "#ffffff");
      const config: PartialVolouxConfig = {
        preset: "flat",
        color: { scheme },
        defaults: { tokens: { inputBg: fill, cardBg: fill } },
      };
      for (const [name, element] of subjects) {
        withBrand(config, element, (page) => {
          const painted = [...page.querySelectorAll<HTMLElement>("*")].find((item) => {
            const own = ownFill(item);
            return (
              own !== undefined && ColorSpaceController.compositeOver(own, "#ffffff") === expected
            );
          });
          assert.ok(painted !== undefined, `${name} paints ${fill}`);
          assert.deepEqual(findUnreadableTexts(painted), [], `${name} on ${fill} (${scheme})`);
        });
      }
    }
  });

  await it("keeps neutral buttons visible on a card of the same color", () => {
    const guard = new ContrastGuardModel();
    for (const preset of ["flat", "soft"] as const) {
      for (const surface of [undefined, { light: "#ffffff", dark: "#1a1d23" }]) {
        for (const scheme of ["light", "dark"] as const) {
          withBrand(
            { preset, color: { scheme, ...(surface === undefined ? {} : { surface }) } },
            createElement(
              Card,
              { testId: "card" },
              createElement(Button, { emphasis: "soft", testId: "button" }, "Cancel"),
            ),
            (page) => {
              const label = `${preset} ${scheme} ${surface === undefined ? "default" : "custom"}`;
              const card = page.querySelector<HTMLElement>("[data-testid=card]");
              const face = page.querySelector<HTMLElement>(
                "[data-testid=button] [data-vx-surface]",
              );
              assert.ok(card !== null && face !== null, label);
              const cardFill = ColorSpaceController.compositeOver(
                card.style.backgroundColor,
                scheme === "dark" ? "#000000" : "#ffffff",
              );
              const buttonFill = ColorSpaceController.compositeOver(
                face.style.backgroundColor,
                cardFill,
              );
              const edge =
                face.style.borderStyle === "solid"
                  ? ColorSpaceController.compositeOver(face.style.borderColor, cardFill)
                  : cardFill;
              const visibility = Math.max(
                guard.computeWcagRatio(buttonFill, cardFill),
                guard.computeWcagRatio(edge, cardFill),
              );
              assert.ok(visibility > 1.1, `${label}: ${visibility.toFixed(2)}`);
            },
          );
        }
      }
    }
  });

  await it("keeps the outlines of empty controls visible in every preset", () => {
    const guard = new ContrastGuardModel("standard");
    const controls = createElement(
      Fragment,
      null,
      createElement(Checkbox, { label: "Box" }),
      createElement(RadioGroup, { options: [{ value: "a", label: "Choice" }] }),
      createElement(Switch, { label: "Track" }),
      createElement(Rating, { testId: "stars" }),
      createElement(PinPad, { testId: "pin" }),
    );
    const outlines = {
      "check box": "[role=checkbox] span",
      radio: "[role=radio] span",
      switch: "[role=switch] > span > span",
      star: "[data-testid=stars] [data-vx-icon=star]",
      "PIN dot": "[data-testid=pin-dot-0]",
    };
    for (const preset of validPresets) {
      const tokens = TokenCompilerController.compile(ConfigController.resolve({ preset }));
      for (const scheme of ["light", "dark"] as const) {
        withBrand({ preset, color: { scheme } }, controls, (page) => {
          for (const [name, selector] of Object.entries(outlines)) {
            const shape = page.querySelector<HTMLElement>(selector);
            const color = shape?.getAttribute("fill") ?? shape?.style.borderColor ?? "";
            const ratio = guard.computeWcagRatio(color, tokens[scheme].canvas);
            assert.ok(ratio >= 2.7, `${name} in ${preset} ${scheme}: ${ratio.toFixed(2)}`);
          }
        });
      }
    }
  });

  await it("draws text in the exact weights of a variable font", () => {
    withBrand(
      { typographyScale: { weights: { regular: 430, medium: 510, semibold: 590 } } },
      createElement(
        Fragment,
        null,
        createElement("p", null, "Plain"),
        createElement(Text, null, "Body"),
        createElement(Text, { weight: "medium" }, "Label"),
        createElement(Button, null, "Save"),
      ),
      (page) => {
        for (const [text, weight] of [
          ["Plain", "430"],
          ["Body", "430"],
          ["Label", "510"],
          ["Save", "590"],
        ] as const) {
          assert.equal(inheritedStyle(findByText(page, text), "font-weight"), weight, text);
        }
      },
    );
  });

  await it("cases every control label like the configured interface text", () => {
    const items = [
      { id: "home", label: "Home", icon: null },
      { id: "inbox", label: "Inbox", icon: null },
    ];
    const options = [
      { value: "day", label: "Day" },
      { value: "week", label: "Week" },
    ];
    const labels: ReadonlyArray<readonly [string, ReactElement]> = [
      ["Day", createElement(Tabs, { items: options })],
      ["Day", createElement(SegmentedControl, { options })],
      ["Draft", createElement(Chip, { label: "Draft" })],
      ["Remote", createElement(Chip, { label: "Remote", onPress: noop })],
      ["Home", createElement(BottomTabBar, { items, activeId: "home", onSelect: noop })],
      ["Home", createElement(NavigationRail, { items, activeId: "home", onSelect: noop })],
      ["Home", createElement(Sidebar, { sections: [{ id: "main", items }], activeId: "home" })],
      ["Revenue", createElement(StatCard, { label: "Revenue", value: "42" })],
      [
        "Owner",
        createElement(DataTable, {
          columns: [{ id: "owner", header: "Owner" }],
          rows: [{ owner: "Ada" }],
          getRowId: () => "1",
        }),
      ],
    ];
    for (const [label, element] of labels) {
      withBrand({ typographyScale: { uiTransform: "uppercase" } }, element, (page) => {
        const transform = inheritedStyle(findByText(page, label), "text-transform");
        assert.equal(transform, "uppercase", label);
      });
      withBrand({}, element, (page) => {
        assert.equal(inheritedStyle(findByText(page, label), "text-transform"), "", label);
      });
    }
  });

  await it("cases the titles above groups of entries by their own setting", () => {
    const section = [
      { id: "edit", label: "Edit", type: "header" } as const,
      { id: "copy", label: "Copy" },
    ];
    const titles: ReadonlyArray<readonly [string, ReactElement]> = [
      ["Edit", createElement(DropdownMenu, { items: section, trigger: "Menu", defaultOpen: true })],
      [
        "Europe",
        createElement(List, {
          sections: [{ id: "eu", title: "Europe", items: ["Oslo"] }],
          renderItem: String,
        }),
      ],
      [
        "Pages",
        createElement(CommandPalette, {
          items: [{ id: "home", label: "Home", group: "Pages" }],
          defaultOpen: true,
        }),
      ],
      ["Contents", createElement(TableOfContents, { items: [], title: "Contents" })],
      ["Section", createElement(Text, { variant: "overline" }, "Section")],
    ];
    for (const [title, element] of titles) {
      withBrand({}, element, (page) => {
        const { style } = findByText(page, title);
        assert.equal(style.textTransform, "uppercase", title);
      });
      withBrand({ typographyScale: { overlineTransform: "none" } }, element, (page) => {
        assert.equal(inheritedStyle(findByText(page, title), "text-transform"), "", title);
      });
    }
  });

  await it("draws text that is passed into a component in the component's own style", () => {
    const fonts = { typographyScale: { roles: { body: "serif", ui: "mono" } } } as const;
    const crumbs = [
      { label: "Home", href: "/" },
      { label: "Docs", href: "/docs" },
    ];
    const step = { id: "1", title: "Deployed", description: "All green", details: "Took 4 min" };
    withBrand(fonts, createElement(Breadcrumbs, { items: crumbs, separator: "/" }), (page) => {
      const label = inheritedStyle(findByText(page, "Home"), "font-family");
      assert.equal(inheritedStyle(findByText(page, "/"), "font-family"), label);
    });
    withBrand(fonts, createElement(ProgressRing, { value: 40, label: "4 of 10" }), (page) => {
      const { style } = findByText(page, "4 of 10");
      assert.match(style.fontFamily, /monospace/u);
      assert.ok(Number.parseFloat(style.fontSize) < 16);
    });
    withBrand(fonts, createElement(Timeline, { items: [step] }), (page) => {
      act(() => {
        page.querySelector<HTMLElement>("button")?.click();
      });
      const description = findByText(page, "All green").style;
      const details = findByText(page, "Took 4 min").style;
      assert.equal(details.fontFamily, description.fontFamily);
      assert.equal(details.fontSize, description.fontSize);
    });
  });

  await it("keeps links in the font of the sentence around them", () => {
    const fonts = { typographyScale: { roles: { body: "serif", ui: "mono" } } } as const;
    const links = [
      createElement(Link, { href: "/terms", key: "a" }, "Terms"),
      createElement(Link, { onPress: noop, key: "b" }, "Privacy"),
    ];
    withBrand(fonts, createElement(Text, null, "Read the ", links), (page) => {
      for (const text of ["Terms", "Privacy"]) {
        const family = inheritedStyle(findByText(page, text), "font-family");
        assert.match(family, /(?<!sans-)serif/u, text);
      }
    });
  });

  await it("cases the small buttons inside other components like every button", () => {
    const toast = { id: "saved", title: "Saved", actionLabel: "View", onAction: noop };
    const buttons: ReadonlyArray<readonly [string, ReactElement]> = [
      ["Save", createElement(Button, null, "Save")],
      [
        "Archive",
        createElement(ActionBar, {
          selectedCount: 2,
          actions: [{ id: "archive", label: "Archive", onPress: noop }],
          onClear: noop,
        }),
      ],
      ["Upgrade", createElement(Banner, { title: "Trial", actionLabel: "Upgrade" })],
      ["Today", createElement(Calendar, { showTodayButton: true })],
      ["Copy", createElement(CodeBlock, { code: "pnpm build", language: "bash" })],
      ["View", createElement(Toast, { items: [toast], portalDisabled: true })],
      ["Clear", createElement(SignaturePad)],
    ];
    const brands: readonly PartialVolouxConfig[] = [
      { typographyScale: { uiTransform: "uppercase" } },
      { defaults: { button: { textTransform: "uppercase" } } },
    ];
    for (const [label, element] of buttons) {
      for (const brand of brands) {
        withBrand(brand, element, (page) => {
          const text = findByText(page, label);
          assert.equal(inheritedStyle(text, "text-transform"), "uppercase", label);
          assert.match(inheritedStyle(text, "letter-spacing"), /^0\.0[34]/, label);
        });
      }
      withBrand({}, element, (page) => {
        assert.equal(inheritedStyle(findByText(page, label), "text-transform"), "", label);
      });
    }
  });

  await it("cases the labels of fields and leaves the text of choices alone", () => {
    const options = [{ value: "daily", label: "Daily" }];
    const config = { typographyScale: { uiTransform: "uppercase" } } as const;
    const fields: ReadonlyArray<readonly [string, ReactElement]> = [
      ["Title", createElement(TextField, { label: "Title" })],
      ["Title", createElement(TextField, { label: "Title", labelMode: "floating" })],
      ["Notes", createElement(TextArea, { label: "Notes" })],
      ["Secret", createElement(PasswordInput, { label: "Secret" })],
      ["Digest", createElement(CheckboxGroup, { label: "Digest", options })],
      ["Digest", createElement(RadioGroup, { label: "Digest", options })],
    ];
    for (const [label, element] of fields) {
      withBrand(config, element, (page) => {
        const transform = inheritedStyle(findByText(page, label), "text-transform");
        assert.equal(transform, "uppercase", label);
        if (label === "Digest") {
          const choice = findByText(page, "Daily");
          assert.equal(inheritedStyle(choice, "text-transform"), "", "Daily");
        }
      });
    }
  });

  await it("outlines small solid buttons in brands that outline every shape", () => {
    const track = { src: "tides.mp3", title: "Tides", durationSec: 90 };
    const buttons: ReadonlyArray<readonly [string, ReactElement]> = [
      ["send-submit", createElement(ChatComposer, { testId: "send", defaultValue: "Hello" })],
      ["play-play-toggle", createElement(AudioPlayer, { testId: "play", ...track })],
    ];
    const outlined = { surface: { border: { colorMode: "foreground", width: 2 } } } as const;
    for (const [testId, element] of buttons) {
      withBrand(outlined, element, (page) => {
        const button = page.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
        assert.equal(button?.style.borderWidth, "2px", testId);
      });
      withBrand({}, element, (page) => {
        const button = page.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
        assert.equal(button?.style.borderWidth, "0px", testId);
      });
    }
  });

  await it("shapes badges, chips, and buttons inside other components like the brand's own", () => {
    const icon = "bell";
    const tabs = [{ id: "home", label: "Home", icon, badge: 5 }];
    const tier = { id: "pro", name: "Pro", monthlyPrice: 9, annualPrice: 90, features: [] };
    const views = [{ id: "mine", label: "Mine", filters: [] }];
    const parts: ReadonlyArray<readonly [string, ReactElement]> = [
      ["7", createElement(Tabs, { items: [{ value: "a", label: "Inbox", badge: "7" }] })],
      ["Popular", createElement(PricingTable, { tiers: [{ ...tier, badge: "Popular" }] })],
      [
        "Live",
        createElement(KeyValueList, {
          items: [{ key: "status", label: "Status", value: "On", badge: "Live" }],
        }),
      ],
      [
        "Beta",
        createElement(Sidebar, {
          sections: [{ id: "main", items: [{ id: "labs", label: "Labs", icon, badge: "Beta" }] }],
        }),
      ],
      ["5", createElement(BottomTabBar, { items: tabs, activeId: "home", onSelect: noop })],
      ["+12%", createElement(StatCard, { label: "Revenue", value: "42", delta: "+12%" })],
      ["Mine", createElement(FilterBar, { ...FILTERS, savedViews: views })],
      ["15m", createElement(DurationPicker, { presets: [{ label: "15m", seconds: 900 }] })],
      ["Refresh", createElement(List, { items: ["A"], renderItem: String, onRefresh: noop })],
      ["1", createElement(PinPad, { length: 4 })],
    ];
    const sharp = { shape: "sharp" } as const;
    const square = { defaults: { badge: sharp, chip: sharp, button: sharp } };
    const plain = { geometry: { radiusBase: 8 } };
    for (const [text, element] of parts) {
      withBrand(square, element, (page) => {
        assert.equal(cornersOf(findByText(page, text)), "0", text);
      });
      withBrand(plain, element, (page) => {
        assert.equal(cornersOf(findByText(page, text)), "9999", text);
      });
    }
  });

  await it("keeps muted and toned text readable on the tints of a dark brand", () => {
    const canvas = "#161B23";
    const color = {
      scheme: "dark",
      canvas: { dark: canvas },
      surface: { dark: "#2B333E" },
      brand: { dark: "#95B0D9" },
      foregroundMuted: { dark: "#B5ADA2" },
    } as const;
    const guard = new ContrastGuardModel("standard");
    const inkOf = (element: HTMLElement): string =>
      element.style.color === "" && element.parentElement !== null
        ? inkOf(element.parentElement)
        : element.style.color;
    const fillBehind = (element: HTMLElement): string => {
      const frame = element.closest<HTMLElement>("[data-vx-surface]");
      const around = frame?.parentElement ?? null;
      return frame === null || around === null
        ? canvas
        : ColorSpaceController.compositeOver(frame.style.backgroundColor, fillBehind(around));
    };
    const text = "Muted text";
    const option = { value: "a", label: "Option", description: text };

    withBrand({ color }, createElement(Text, { muted: true }, text), (page) => {
      assert.equal(inkOf(findByText(page, text)).toUpperCase(), "#B5ADA2", "exact on the page");
    });
    for (const [name, element, texts] of [
      [
        "toast",
        createElement(Toast, {
          items: [
            {
              id: "a",
              title: "Saved",
              description: text,
              tone: "brand",
              actionLabel: "Show",
              onAction: noop,
            },
          ],
          portalDisabled: true,
        }),
        [text, "Show"],
      ],
      [
        "alert on a card",
        createElement(
          Card,
          null,
          createElement(Alert, { title: "News", description: text, tone: "brand" }),
        ),
        [text],
      ],
      [
        "selected option on a card",
        createElement(
          Card,
          null,
          createElement(RadioGroup, { defaultValue: "a", options: [option], variant: "card" }),
        ),
        [text],
      ],
      [
        "surface",
        createElement(
          Card,
          { tier: "overlay", tone: "brand" },
          createElement(Text, { muted: true }, text),
        ),
        [text],
      ],
    ] as const) {
      withBrand({ color }, element, (page) => {
        for (const item of texts) {
          const label = findByText(page, item);
          const fill = fillBehind(label);
          assert.ok(guard.passes(inkOf(label), fill), `${name}: ${inkOf(label)} on ${fill}`);
          assert.ok(!guard.passes("#B5ADA2", fill), `${name}: the color of the page is too faint`);
        }
      });
    }
  });

  await it("gives the rows of every dropdown the corners of their panel", () => {
    const options = [
      { value: "a", label: "Alpha" },
      { value: "b", label: "Beta" },
    ];
    const menuItems = [{ id: "a", label: "Alpha" }];
    const panels: ReadonlyArray<readonly [string, string, ReactElement]> = [
      ["Select", '[role="option"]', createElement(Select, { options })],
      ["Combobox", '[role="option"]', createElement(Combobox, { options })],
      ["MultiSelect", '[role="option"]', createElement(MultiSelect, { options })],
      [
        "DropdownMenu",
        '[role="menuitem"]',
        createElement(DropdownMenu, { trigger: "Open", items: menuItems }),
      ],
      [
        "CommandPalette",
        '[role="option"]',
        createElement(CommandPalette, { open: true, items: menuItems }),
      ],
    ];
    for (const [name, selector, element] of panels) {
      assert.equal(rowRadius("0px", selector, element), "0px", `${name} in a square panel`);
      const roundRadius = Number.parseInt(rowRadius("24px", selector, element), 10);
      assert.ok(roundRadius >= 16 && roundRadius < 24, `${name} in a round panel`);
    }
  });

  await it("uses the configured heading font and text color in the Markdown preview", () => {
    withBrand(
      {
        color: { foreground: { light: "#3a0ca3" } },
        typographyScale: { fontFamily: { serif: ["Fraunces"] }, roles: { heading: "serif" } },
      },
      createElement(MarkdownInput, { defaultMode: "preview", defaultValue: "# Plan\n\nBody" }),
      (page) => {
        assert.equal(inheritedStyle(findByText(page, "Plan"), "font-family"), "Fraunces");
        assert.equal(inheritedStyle(findByText(page, "Body"), "color"), "#3a0ca3");
      },
    );
  });

  await it("keeps the corners of a very round brand out of the text", () => {
    const text = "Ship it";
    const message = { id: "m1", senderId: "ada", senderName: "Ada", body: text, timestamp: "9:00" };
    const event = { id: "e1", title: text, startMinutes: 540, endMinutes: 600, dayIndex: 0 };
    const boxes: ReadonlyArray<readonly [string, number, ReactElement]> = [
      ["ScheduleView", 20, createElement(ScheduleView, { events: [event], defaultView: "day" })],
      [
        "StreamingMessage",
        27,
        createElement(StreamingMessage, {
          content: "",
          defaultReasoningExpanded: true,
          reasoning: text,
        }),
      ],
      ["CodeBlock", 33, createElement(CodeBlock, { code: "a", language: text })],
      ["DiffViewer", 33, createElement(DiffViewer, { before: "a", after: "b", title: text })],
      ["ChatThread", 20, createElement(ChatThread, { currentUserId: "me", messages: [message] })],
    ];
    const config = { geometry: { spacingUnit: 4, radiusBase: 200 } };
    for (const [name, largest, element] of boxes) {
      withBrand(config, element, (page) => {
        const radius = closestRadius(findByText(page, text));
        assert.ok(radius > 10 && radius <= largest, `${name} has corners of ${radius}px`);
      });
    }

    const fields: ReadonlyArray<readonly [string, number, ReactElement]> = [
      ["TextArea", 20, createElement(TextArea, {})],
      ["MarkdownInput", 20, createElement(MarkdownInput, {})],
      ["ChatComposer", 32, createElement(ChatComposer, {})],
    ];
    for (const [name, largest, element] of fields) {
      withBrand({ ...config, defaults: { input: { shape: "pill" } } }, element, (page) => {
        const field = page.querySelector<HTMLElement>("textarea");
        assert.ok(field !== null, `${name} has a field`);
        assert.equal(closestRadius(field), largest, name);
      });
    }
  });

  await it("makes room for large text instead of cutting it off", () => {
    const widthOf = (baseSize: number, element: ReactElement, testId: string): number => {
      let width = Number.NaN;
      withBrand({ typography: { baseSize } }, element, (page) => {
        const node = page.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
        width = Number.parseFloat(node?.style.width ?? "");
      });
      return width;
    };
    const rail = createElement(NavigationRail, {
      activeId: "home",
      items: [{ id: "home", label: "Dashboard", icon: "house" }],
      onSelect: noop,
      testId: "rail",
    });
    assert.equal(widthOf(16, rail, "rail"), 76);
    assert.ok(widthOf(22, rail, "rail") > 95);

    const table = createElement(DataTable, {
      columns: [{ id: "region", header: "Region" }],
      getRowId: () => "1",
      rows: [{ region: "eu-central-1" }],
      testId: "table",
    });
    withBrand({ typography: { baseSize: 22 } }, table, (page) => {
      const header = findByText(page, "Region").closest<HTMLElement>('[role="columnheader"]');
      assert.ok(Number.parseFloat(header?.style.width ?? "") > 200);
    });

    withBrand(
      { typography: { baseSize: 22 } },
      createElement(CurrencyInput, { currencies: ["USD", "EUR", "GBP"], testId: "amount" }),
      (page) => {
        const amount = page.querySelector<HTMLElement>('[data-testid="amount"]');
        assert.equal(amount?.parentElement?.style.flexWrap, "wrap");
        assert.ok(Number.parseFloat(amount.style.flexBasis) > 100);
      },
    );
  });

  await it("sizes small controls with the brand's text and puts them on its first line", () => {
    for (const [baseSize, box, track, icon] of [
      [16, 20, 24, 18],
      [22, 28, 34, 24],
      [12, 16, 18, 14],
    ] as const) {
      withBrand(
        { typography: { baseSize } },
        createElement(
          Fragment,
          null,
          createElement(Checkbox, { label: "Box", description: "More" }),
          createElement(Switch, { label: "Track", description: "More" }),
          createElement(Alert, { title: "Note" }),
        ),
        (page) => {
          const line = (text: string): number => {
            const label = findByText(page, text);
            const offset = pixels(label.parentElement, "margin-top");
            return (Number.isNaN(offset) ? 0 : offset) + pixels(label, "line-height") / 2;
          };
          const checkbox = page.querySelector("[role=checkbox] span");
          const boxMiddle = pixels(checkbox?.parentElement ?? null, "margin-block") + box / 2;
          assert.equal(pixels(checkbox, "height"), box);
          assert.ok(Math.abs(boxMiddle - line("Box")) <= 0.5, `check box at ${baseSize}px`);

          const switchTrack = page.querySelector("[role=switch] > span > span");
          const trackMiddle = pixels(switchTrack, "margin-block") + track / 2;
          assert.equal(pixels(switchTrack, "height"), track);
          assert.ok(Math.abs(trackMiddle - line("Track")) <= 0.5, `switch at ${baseSize}px`);

          const alertIcon = page.querySelector("[data-vx-icon=info-circle]");
          const iconMiddle = pixels(alertIcon?.parentElement ?? null, "margin-block") + icon / 2;
          assert.equal(alertIcon?.getAttribute("width"), String(icon));
          assert.ok(Math.abs(iconMiddle - line("Note")) <= 0.5, `alert at ${baseSize}px`);
        },
      );
    }
  });

  await it("centers small labels in the box around them", () => {
    withBrand(
      {},
      createElement(
        Fragment,
        null,
        createElement(Slider, { defaultValue: 41, showValueTooltip: true }),
        createElement(RangeSlider, { defaultValue: [12, 87] }),
        createElement(SignaturePad, {}),
        createElement(List, {
          sections: [{ id: "a", title: "Platform", items: ["One"] }],
          renderItem: String,
        }),
        createElement(PricingTable, {
          tiers: [
            {
              id: "a",
              name: "Pro",
              monthlyPrice: 1,
              annualPrice: 1,
              features: [],
              badge: "Popular",
            },
          ],
        }),
        createElement(FilterBar, {
          ...FILTERS,
          savedViews: [{ id: "v", label: "Mine", filters: [] }],
          activeViewId: "v",
        }),
      ),
      (page) => {
        for (const text of ["41", "12 – 87", "Undo", "Platform", "Popular", "Mine"]) {
          assert.ok(hasOwnLine(findByText(page, text)), text);
        }
      },
    );
  });

  await it("lets shadows and focus rings reach past parts that have unfolded", () => {
    const button = createElement("button", { type: "button" }, "Inside");
    const branch = { id: "a", label: "A", children: [{ id: "b", label: "Inside" }] };
    const parts: ReadonlyArray<readonly [string, ReactElement]> = [
      ["Alert", createElement(Alert, { title: "Inside" })],
      ["Banner", createElement(Banner, { title: "Inside" })],
      ["Collapsible", createElement(Collapsible, { defaultOpen: true, trigger: "More" }, button)],
      [
        "Accordion",
        createElement(Accordion, {
          defaultOpenIds: ["a"],
          items: [{ id: "a", title: "A", content: button }],
        }),
      ],
      ["FormField hint", createElement(FormField, { label: "Name", hint: "Inside" })],
      ["FormField error", createElement(FormField, { label: "Name", error: "Inside" })],
      ["TreeView", createElement(TreeView, { nodes: [branch], defaultExpandedIds: ["a"] })],
      [
        "StreamingMessage",
        createElement(StreamingMessage, {
          content: "Done",
          defaultReasoningExpanded: true,
          reasoning: "Inside",
        }),
      ],
      [
        "TableOfContents",
        createElement(TableOfContents, {
          compact: true,
          defaultExpanded: true,
          items: [{ id: "a", label: "Inside", depth: 1 }],
        }),
      ],
      [
        "Sidebar",
        createElement(Sidebar, {
          sections: [
            { id: "s", title: "S", collapsible: true, items: [{ id: "a", label: "Inside" }] },
          ],
        }),
      ],
    ];
    for (const [name, part] of parts) {
      withBrand({}, part, (page) => {
        const folds: string[] = [];
        let box = findByText(page, "Inside").parentElement;
        while (box !== null) {
          if (box.parentElement?.style.gridTemplateRows === "1fr") {
            folds.push(box.style.overflow);
          }
          box = box.parentElement;
        }
        assert.ok(folds.length > 0, `${name} can fold`);
        assert.ok(
          folds.every((overflow) => overflow === "visible"),
          `${name}: ${folds.join(", ")}`,
        );
      });
    }
  });

  await it("gives controls a width of their own where nothing else does", () => {
    const OPTIONS = [{ value: "a", label: "A" }];
    const controls: ReadonlyArray<readonly [string, ReactElement, number, number]> = [
      ["Select", createElement(Select, { options: OPTIONS }), 200, 276],
      ["MultiSelect", createElement(MultiSelect, { options: OPTIONS }), 240, 330],
      ["DatePicker", createElement(DatePicker, {}), 240, 330],
      ["Slider", createElement(Slider, { ariaLabel: "Volume" }), 160, 160],
      ["RangeSlider", createElement(RangeSlider, { ariaLabel: "Price" }), 160, 160],
      ["ProgressBar", createElement(ProgressBar, { value: 40 }), 160, 160],
      ["MapSurface", createElement(MapSurface, { center: { lat: 0, lng: 0 } }), 280, 280],
    ];
    for (const [name, element, width, largeWidth] of controls) {
      assert.deepEqual(
        [readOwnWidth(16, element), readOwnWidth(22, element)],
        [width, largeWidth],
        name,
      );
    }
  });

  await it("spaces the parts inside components by the brand's own spacing", () => {
    const SPACES = [
      "column-gap",
      "gap",
      "margin-block-end",
      "margin-bottom",
      "margin-top",
      "padding",
      "padding-block",
      "padding-bottom",
      "padding-inline",
      "padding-top",
      "row-gap",
    ];
    // Narrower spaces belong to press areas, marks in running text, and small counters.
    const readSpaces = (spacingUnit: number, element: ReactElement): readonly number[] => {
      let spaces: readonly number[] = [];
      withBrand({ geometry: { spacingUnit, radiusBase: 4 } }, element, (page) => {
        spaces = [...page.querySelectorAll<HTMLElement>("[style]")].flatMap((node) =>
          SPACES.map((name) => Number.parseFloat(node.style.getPropertyValue(name))).filter(
            (space) => space >= (spacingUnit / 4) * 6,
          ),
        );
      });
      return spaces;
    };

    const elements: ReadonlyArray<readonly [string, ReactElement]> = [
      [
        "Alert",
        createElement(Alert, { title: "Saved", description: "All done", dismissible: true }),
      ],
      ["Banner", createElement(Banner, { title: "News", actionLabel: "Read", dismissible: true })],
      ["Breadcrumbs", createElement(Breadcrumbs, { items: [{ label: "A" }, { label: "B" }] })],
      ["Calendar", createElement(Calendar, { defaultValue: "2026-03-15", showTodayButton: true })],
      ["Card", createElement(Card, null, "Text")],
      [
        "ChartSuite",
        createElement(ChartSuite, {
          type: "donut",
          title: "Sales",
          series: [{ id: "a", label: "A", data: [{ label: "Q1", value: 4 }] }],
        }),
      ],
      ["CheckboxGroup", createElement(CheckboxGroup, { label: "Pick", options: [] })],
      ["Chip", createElement(Chip, { label: "New" })],
      ["CodeBlock", createElement(CodeBlock, { code: "a", title: "a.ts" })],
      ["Drawer", createElement(Drawer, { defaultOpen: true, title: "Filters" }, "Text")],
      ["EmptyState", createElement(EmptyState, { title: "Nothing here", description: "Yet" })],
      [
        "KeyValueList",
        createElement(KeyValueList, { items: [{ key: "a", label: "A", value: "1" }] }),
      ],
      ["Modal", createElement(Modal, { defaultOpen: true, title: "Rename" }, "Text")],
      ["StatCard", createElement(StatCard, { label: "Users", value: "12" })],
      ["Timeline", createElement(Timeline, { items: [{ id: "a", title: "Start" }] })],
      ["Toast", createElement(Toast, { title: "Saved" })],
    ];
    for (const [name, element] of elements) {
      const regular = readSpaces(4, element);
      assert.ok(regular.length > 0, `${name} has spaces`);
      assert.deepEqual(
        readSpaces(8, element),
        regular.map((space) => space * 2),
        name,
      );
    }
  });

  await it("draws every line of a component in the brand's border width", () => {
    const rows = [{ id: "1", region: "Oslo" }];
    const table = { columns: [{ id: "region", header: "Region" }], getRowId: () => "1", rows };

    for (const element of [
      createElement(BottomTabBar, {
        activeId: "a",
        items: [{ id: "a", label: "Home", icon: "house" }],
        onSelect: noop,
      }),
      createElement(Card, null, "Content"),
      createElement(CodeBlock, { code: "const a = 1;", title: "a.ts" }),
      createElement(DataTable, table),
      createElement(Drawer, { open: true, title: "Filters" }, "Content"),
      createElement(MarkdownInput, { defaultValue: "Text" }),
      createElement(TopAppBar, { scrolled: true, title: "Settings" }),
    ]) {
      assert.deepEqual([...lineWidths(element)], [3]);
    }

    // The frame of a check box stays thin enough for the mark inside.
    assert.deepEqual(
      lineWidths(createElement(DataTable, { ...table, selectable: true })),
      new Set([3, 2]),
    );
  });

  await it("reports misuse in the console only while the configuration allows it", () => {
    const originalWarn = console.warn;
    let warnings = 0;
    console.warn = (): void => {
      warnings += 1;
    };
    try {
      const unsafeLink = createElement(Link, { href: ["javascript", "alert(1)"].join(":") }, "Go");
      withBrand({ interaction: { diagnostics: false } }, unsafeLink, noop);
      assert.equal(warnings, 0);
      withBrand({}, unsafeLink, noop);
      assert.equal(warnings, 1);
    } finally {
      console.warn = originalWarn;
    }
  });
});
