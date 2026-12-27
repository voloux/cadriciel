import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ContrastGuardModel } from "@voloux/ui/tokens";

import {
  ActionBar,
  BackToTop,
  BottomTabBar,
  Button,
  Card,
  ChatComposer,
  Chip,
  Combobox,
  CurrencyInput,
  DatePicker,
  FileUpload,
  FloatingActionButton,
  Link,
  MarkdownInput,
  MultiSelect,
  NavigationRail,
  NumberInput,
  PasswordInput,
  PhoneInput,
  Rating,
  RichTextEditor,
  SearchInput,
  SegmentedControl,
  Select,
  Sidebar,
  SkipLink,
  SplitButton,
  StatCard,
  Surface,
  TagInput,
  TextArea,
  TextField,
  TopAppBar,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle } from "@voloux/ui/primitives";

type Render = (style: PrimitiveStyle) => ReactElement;

function ignore(): void {}

const ITEMS = [
  { id: "home", label: "Home", icon: "house" as const },
  { id: "team", label: "Team", icon: "people" as const },
];
const OPTIONS = [{ value: "a", label: "Alpha" }];

/** Components whose own surface lies on their outermost box, and shows texts of its own. */
const WITH_TEXT: Readonly<Record<string, Render>> = {
  ActionBar: (style) =>
    createElement(ActionBar, {
      selectedCount: 2,
      actions: [{ id: "a", label: "Archive", onPress: ignore }],
      onClear: ignore,
      style,
    }),
  BottomTabBar: (style) =>
    createElement(BottomTabBar, {
      items: ITEMS,
      activeId: "home",
      onSelect: ignore,
      ariaLabel: "Main",
      style,
    }),
  Card: (style) => createElement(Card, { style }, "Text"),
  ChatComposer: (style) =>
    createElement(ChatComposer, { ariaLabel: "Message", onSend: ignore, style }),
  Combobox: (style) => createElement(Combobox, { ariaLabel: "Letter", options: OPTIONS, style }),
  CurrencyInput: (style) =>
    createElement(CurrencyInput, { ariaLabel: "Price", currency: "EUR", style }),
  DatePicker: (style) => createElement(DatePicker, { ariaLabel: "Day", style }),
  FileUpload: (style) =>
    createElement(FileUpload, { ariaLabel: "Files", files: [], onFilesAdded: ignore, style }),
  MarkdownInput: (style) => createElement(MarkdownInput, { ariaLabel: "Notes", style }),
  MultiSelect: (style) =>
    createElement(MultiSelect, { ariaLabel: "Letters", options: OPTIONS, style }),
  NavigationRail: (style) =>
    createElement(NavigationRail, {
      items: ITEMS,
      activeId: "home",
      onSelect: ignore,
      ariaLabel: "Main",
      style,
    }),
  NumberInput: (style) => createElement(NumberInput, { ariaLabel: "Count", style }),
  PasswordInput: (style) => createElement(PasswordInput, { ariaLabel: "Password", style }),
  PhoneInput: (style) => createElement(PhoneInput, { ariaLabel: "Phone", style }),
  RichTextEditor: (style) => createElement(RichTextEditor, { ariaLabel: "Text", style }),
  SearchInput: (style) => createElement(SearchInput, { ariaLabel: "Search", style }),
  SegmentedControl: (style) =>
    createElement(SegmentedControl, { ariaLabel: "Letter", options: OPTIONS, style }),
  Select: (style) => createElement(Select, { ariaLabel: "Letter", options: OPTIONS, style }),
  "native Select": (style) =>
    createElement(Select, {
      ariaLabel: "Letter",
      nativeProgressive: true,
      options: OPTIONS,
      style,
    }),
  Sidebar: (style) =>
    createElement(Sidebar, {
      sections: [{ id: "main", title: "Main", items: ITEMS }],
      activeId: "home",
      ariaLabel: "Main",
      style,
    }),
  StatCard: (style) => createElement(StatCard, { label: "Users", value: "981", style }),
  Surface: (style) => createElement(Surface, { style }, "Text"),
  "pressable Surface": (style) =>
    createElement(Surface, { interactive: true, onPress: ignore, style }, "Text"),
  TagInput: (style) => createElement(TagInput, { ariaLabel: "Tags", style }),
  TextArea: (style) => createElement(TextArea, { ariaLabel: "Notes", style }),
  TextField: (style) => createElement(TextField, { ariaLabel: "Name", style }),
  TopAppBar: (style) => createElement(TopAppBar, { title: "Inbox", style }),
  "scrolled TopAppBar": (style) =>
    createElement(TopAppBar, { title: "Inbox", scrolled: true, style }),
};

/** Buttons, whose text has the color of the button until the app gives another one. */
const BUTTONS: Readonly<Record<string, Render>> = {
  BackToTop: (style) => createElement(BackToTop, { onPress: ignore, style }),
  FloatingActionButton: (style) =>
    createElement(FloatingActionButton, { icon: "plus", ariaLabel: "Add", style }),
  SkipLink: (style) => createElement(SkipLink, { targetId: "main", style }),
  SplitButton: (style) =>
    createElement(SplitButton, {
      label: "Save",
      menuItems: [{ id: "a", label: "Save as" }],
      onPress: ignore,
      style,
    }),
};

function render(element: ReactElement): ReturnType<typeof DomTestController.renderWeb> {
  return DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { preset: "elevated", motion: { reducedMotion: "instant" } } },
      element,
    ),
  );
}

function findPainted(
  page: ReturnType<typeof DomTestController.renderWeb>,
  color: string,
): readonly HTMLElement[] {
  const nodes = page.container.ownerDocument.querySelectorAll<HTMLElement>("*");
  return [...nodes].filter((node) => node.style.backgroundColor === color);
}

/** The explicit text colors on a surface, without those of parts that lie on another color. */
function readInks(surface: HTMLElement): readonly string[] {
  return [...surface.querySelectorAll<HTMLElement>("input, textarea, span, p, h1, h2, h3")]
    .filter((node) => {
      if (node.closest('[aria-checked="true"]') !== null) {
        return false;
      }
      const filled = node.closest<HTMLElement>('[style*="background-color"]');
      return filled === surface || filled?.style.backgroundColor === "transparent";
    })
    .map((node) => node.style.color)
    .filter((color) => color.startsWith("#") || color.startsWith("rgb"));
}

void describe("the colors, borders, and corners in a style", async () => {
  await it("are painted by the surface of a component, not hidden behind it", () => {
    for (const [name, element] of Object.entries({ ...WITH_TEXT, ...BUTTONS })) {
      const page = render(
        element({ backgroundColor: "#0b1f4b", borderWidth: 5, borderRadius: 3, marginTop: 7 }),
      );
      const painted = findPainted(page, "#0b1f4b");
      assert.equal(painted.length, 1, `${name}: one box has the color`);
      const [surface] = painted;
      assert.ok(surface, name);
      assert.ok(surface.hasAttribute("data-vx-surface"), `${name}: the surface has it`);
      assert.equal(surface.style.borderTopWidth, "5px", `${name}: and the border`);
      assert.equal(surface.style.borderBottomWidth, "5px", `${name}: on each side`);
      assert.equal(surface.style.borderTopLeftRadius, "3px", `${name}: and the corners`);
      page.unmount();
    }
  });

  await it("keep the texts on a surface readable", () => {
    const guard = new ContrastGuardModel("standard");
    for (const [name, element] of Object.entries(WITH_TEXT)) {
      for (const color of ["#0b1f4b", "#fde047"]) {
        const page = render(element({ backgroundColor: color }));
        const [surface] = findPainted(page, color);
        assert.ok(surface, name);
        for (const ink of readInks(surface)) {
          assert.ok(guard.passes(ink, color, "text"), `${name}: ${ink} on ${color}`);
        }
        page.unmount();
      }
    }
  });

  await it("never replace the focus ring, which is a shadow as well", () => {
    const controls: Readonly<Record<string, Render>> = {
      Button: (style) => createElement(Button, { style }, "Save"),
      Chip: (style) => createElement(Chip, { label: "Filter", onPress: ignore, style }),
      Link: (style) => createElement(Link, { href: "#", style }, "Docs"),
      Rating: (style) => createElement(Rating, { ariaLabel: "Rating", style }),
      TextField: (style) => createElement(TextField, { ariaLabel: "Name", style }),
    };
    for (const [name, element] of Object.entries(controls)) {
      const page = render(element({ boxShadow: "0 1px 2px red" }));
      const shadows = (): readonly string[] =>
        [...page.container.querySelectorAll<HTMLElement>("*")]
          .map((node) => node.style.boxShadow)
          .filter((shadow) => shadow.includes("red"));
      assert.deepEqual(shadows(), ["0 1px 2px red"], `${name}: only the given shadow`);
      const target = page.container.querySelector<HTMLElement>(
        'button, a, input, [role="slider"], [tabindex="0"]',
      );
      assert.ok(target, name);
      act(() => {
        target.focus();
      });
      assert.equal(shadows().length, 1, name);
      assert.match(shadows()[0] ?? "", /^0 0 0 .+, 0 1px 2px red$/u, `${name}: the ring before it`);
      page.unmount();
    }
  });
});
