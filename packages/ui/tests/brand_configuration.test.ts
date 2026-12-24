import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { Fragment, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  AlertDialog,
  BottomSheet,
  Button,
  Card,
  ChartSuite,
  ChatComposer,
  Checkbox,
  CheckboxGroup,
  Chip,
  Coachmark,
  ColorPicker,
  Combobox,
  CommandPalette,
  CurrencyInput,
  DatePicker,
  Drawer,
  DropdownMenu,
  EmptyState,
  Heading,
  Link,
  MarkdownInput,
  Modal,
  MultiSelect,
  NotificationCenter,
  NumberInput,
  PasswordInput,
  PhoneInput,
  Popover,
  PricingTable,
  RadioGroup,
  RangeSlider,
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
  Toast,
  TopAppBar,
  VolouxProvider,
} from "../dist/index.js";
import { ColorSpaceController, ContrastGuardModel } from "../dist/tokens/index.js";

import type { ReactElement } from "react";

import type { PartialVolouxConfig } from "@voloux/ui/config";

const noop = (): void => {};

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
});
