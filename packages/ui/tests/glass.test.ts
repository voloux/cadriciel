import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  ActionBar,
  Alert,
  AlertDialog,
  BackToTop,
  Banner,
  BottomSheet,
  Breadcrumbs,
  Button,
  Card,
  Checkbox,
  Coachmark,
  CommandPalette,
  CommentThread,
  ContextMenu,
  Drawer,
  DropdownMenu,
  FloatingActionButton,
  HoverCard,
  IconButton,
  Modal,
  Pagination,
  Popover,
  RadioGroup,
  ReactionPicker,
  RuntimeCssView,
  Select,
  Toast,
  ToggleButton,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

import type { PartialVolouxConfig } from "../dist/index.js";

const noop = (): void => {};

const ITEMS = [
  { id: "edit", label: "Edit" },
  { id: "share", label: "Share", children: [{ id: "copy", label: "Copy" }] },
];

const FRUITS = [{ value: "apple", label: "Apple" }];

/** What appears on a page. Without a prop for it, a press on the trigger opens it. */
const PANELS: Readonly<Record<string, (open: boolean) => ReactElement | null>> = {
  ActionBar: (open) =>
    createElement(ActionBar, { actions: [], onClear: noop, selectedCount: open ? 1 : 0 }),
  Alert: (open) =>
    open ? createElement(Alert, { title: "News", dismissible: true, testId: "note" }) : null,
  AlertDialog: (open) => createElement(AlertDialog, { open, title: "Delete?" }),
  BackToTop: (open) => createElement(BackToTop, { visible: open }),
  Banner: (open) =>
    open ? createElement(Banner, { title: "News", dismissible: true, testId: "note" }) : null,
  BottomSheet: (open) => createElement(BottomSheet, { open, title: "Filters" }),
  Breadcrumbs: () =>
    createElement(Breadcrumbs, {
      items: ["Home", "Docs", "Guides", "Start"].map((label) => ({ label, onPress: noop })),
      maxItems: 2,
    }),
  Coachmark: (open) =>
    createElement(Coachmark, { open, steps: [{ title: "New", description: "Look here" }] }),
  CommandPalette: (open) => createElement(CommandPalette, { open, items: ITEMS }),
  CommentThread: (open) =>
    open
      ? createElement(CommentThread, {
          comments: [{ id: "one", author: "Ada", body: "Hello", timestamp: "now" }],
        })
      : null,
  ContextMenu: (open) => createElement(ContextMenu, { open, items: ITEMS, trigger: "Photo" }),
  Drawer: (open) => createElement(Drawer, { open, title: "Menu" }),
  DropdownMenu: (open) => createElement(DropdownMenu, { open, items: ITEMS, trigger: "Menu" }),
  FloatingActionButton: () =>
    createElement(FloatingActionButton, {
      actions: [{ id: "note", label: "Note", icon: "plus-lg", onPress: noop }],
      ariaLabel: "New",
      icon: "plus-lg",
    }),
  HoverCard: (open) => createElement(HoverCard, { open, content: "Ada", trigger: "Author" }),
  Modal: (open) => createElement(Modal, { open, title: "Details" }),
  Popover: (open) => createElement(Popover, { open, trigger: "Info" }, "Text"),
  ReactionPicker: () =>
    createElement(ReactionPicker, {
      expandable: true,
      reactions: [{ id: "up", emoji: "+1", label: "Good", count: 1 }],
    }),
  Select: () => createElement(Select, { ariaLabel: "Fruit", options: FRUITS }),
  Toast: (open) => createElement(Toast, { items: open ? [{ id: "one", title: "Saved" }] : [] }),
};

/** These have no way out of their own: once the page has no use for them, they are gone. */
const GOES_AT_ONCE: ReadonlySet<string> = new Set([
  "ActionBar",
  "BackToTop",
  "Breadcrumbs",
  "CommentThread",
  "Toast",
]);

const GLASS = '[data-vx-surface][style*="backdrop-filter"]';

/** Clicks everything that opens or closes something, except for what is already going away. */
function clickAll(selector: string): void {
  for (const element of document.querySelectorAll<HTMLElement>(selector)) {
    if (element.closest("[inert]") === null) {
      act(() => {
        element.click();
      });
    }
  }
}

/** Whether an animation of the stylesheet changes the opacity. */
function isFade(animation: string): boolean {
  const [name = ""] = animation.split(" ");
  const [, steps = ""] = RuntimeCssView.render().split(`@keyframes ${name} {`);
  return steps.slice(0, steps.indexOf("\n}")).includes("opacity");
}

/** Glass only shows what is behind it, blurred, while nothing around it fades. */
function assertBlurred(when: string): void {
  const surfaces = [...document.querySelectorAll<HTMLElement>(GLASS)].filter(
    // What lies inside of another glass surface only sees the color of that one.
    (surface) => surface.parentElement?.closest(GLASS) === null,
  );
  let hasMotion = false;
  for (const surface of surfaces) {
    hasMotion ||= surface.style.animation.startsWith("vx-") || surface.style.opacity === "0";
    let box = surface.parentElement;
    while (box?.style.backdropFilter === "") {
      hasMotion ||= box.style.animation.startsWith("vx-");
      assert.ok(!isFade(box.style.animation), `${when}: ${box.outerHTML.slice(0, 200)}`);
      assert.ok(["", "1"].includes(box.style.opacity), `${when}: ${box.outerHTML.slice(0, 200)}`);
      box = box.parentElement;
    }
  }
  assert.ok(hasMotion, `${when}: the surface moves or fades`);
}

/** Shows a panel and takes it away again, with time for its animations. */
function assertBlurredThroughout(name: string, config: PartialVolouxConfig): void {
  const page = (open: boolean): ReactElement =>
    createElement(VolouxProvider, { config }, PANELS[name]?.(open));
  const tree = DomTestController.renderWeb(page(false));
  // Test pages take no time for animations otherwise.
  Object.defineProperty(navigator, "userAgent", { configurable: true, value: "Chrome/134" });
  try {
    tree.rerender(page(true));
    clickAll('[aria-expanded="false"]');
    assertBlurred("while it appears");
    if (!GOES_AT_ONCE.has(name)) {
      clickAll('[data-testid="note-dismiss"], [aria-expanded="true"]:not([role="menuitem"])');
      if (document.querySelector('[data-testid="note"]') === null) {
        tree.rerender(page(false));
      }
      assertBlurred("while it goes away");
    }
  } finally {
    tree.unmount();
  }
}

/** What can be pressed, and the part that is held down. */
const PRESSED: Readonly<Record<string, readonly [ReactElement, string]>> = {
  BackToTop: [createElement(BackToTop, { visible: true }), "button"],
  Button: [createElement(Button, null, "Save"), "button"],
  Card: [createElement(Card, { onPress: noop }, createElement("p", null, "Text")), "p"],
  Checkbox: [createElement(Checkbox, { label: "Agree" }), '[role="checkbox"]'],
  FloatingActionButton: [
    createElement(FloatingActionButton, { ariaLabel: "New", icon: "plus-lg" }),
    "button",
  ],
  IconButton: [createElement(IconButton, { ariaLabel: "Close", icon: "x" }), "button"],
  Pagination: [createElement(Pagination, { page: 1, totalPages: 3 }), '[aria-label="Page 2"]'],
  RadioGroup: [
    createElement(RadioGroup, { label: "Plan", options: [{ value: "a", label: "Free" }] }),
    '[role="radio"]',
  ],
  ToggleButton: [createElement(ToggleButton, null, "Bold"), "button"],
};

/** Whether an element is matched by the rule of the stylesheet with this declaration. */
function hasRule(element: HTMLElement, declaration: string): boolean {
  const css = RuntimeCssView.render();
  const end = css.lastIndexOf(" {", css.indexOf(declaration));
  const selector = css.slice(css.lastIndexOf("\n", end), end).trim();
  return css.includes(declaration) && element.matches(selector);
}

/** The opacity of an element, with the rules for the boxes that move pressed controls. */
function readOpacity(element: HTMLElement): number {
  if (hasRule(element, "opacity: 1 !important;")) {
    return 1;
  }
  const takesOver =
    element.style.opacity === "" && hasRule(element, "opacity: var(--vx-box-opacity);");
  const value = takesOver
    ? element.closest<HTMLElement>("[data-motion-mode]")?.style.getPropertyValue("--vx-box-opacity")
    : element.style.opacity;
  return value === undefined || value === "" ? 1 : Number(value);
}

await describe("Glass", async () => {
  for (const name of Object.keys(PANELS)) {
    // oxlint-disable-next-line no-await-in-loop -- the tests share one document
    await it(`is blurred while it appears and goes away: ${name}`, () => {
      assertBlurredThroughout(name, { preset: "frosted-acrylic" });
    });
  }

  for (const name of ["AlertDialog", "BottomSheet", "Drawer", "Modal"]) {
    // oxlint-disable-next-line no-await-in-loop -- the tests share one document
    await it(`is blurred on a backdrop without a blur of its own: ${name}`, () => {
      assertBlurredThroughout(name, {
        defaults: { sheet: { backdropBlur: false } },
        preset: "frosted-acrylic",
      });
    });
  }

  await it("fades itself while it is pressed, and not a box around it", () => {
    // Any configuration can have glass, and an opacity of its own for what is pressed.
    const configs = [
      { preset: "frosted-acrylic" },
      {
        defaults: { button: { emphasis: "soft" } },
        interaction: { press: { opacity: 0.4 } },
        preset: "elevated",
        surface: { material: "frosted" },
      },
    ] as const;
    for (const config of configs) {
      for (const [name, [control, selector]] of Object.entries(PRESSED)) {
        const tree = DomTestController.renderWeb(
          createElement(VolouxProvider, { config }, control),
        );
        try {
          const pressed = tree.container.querySelector<HTMLElement>(selector);
          assert.ok(pressed !== null, name);
          act(() => {
            pressed.dispatchEvent(
              new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" }),
            );
          });
          const around = pressed.closest<HTMLElement>("[data-vx-surface]");
          const glass = [
            ...pressed.querySelectorAll<HTMLElement>("[data-vx-surface]"),
            around,
          ].find((surface) => (surface?.style.backdropFilter ?? "").startsWith("blur("));
          assert.ok(glass !== null && glass !== undefined, `${name} is made of glass`);
          for (let box = glass.parentElement; box !== null; box = box.parentElement) {
            assert.equal(readOpacity(box), 1, `${name}: ${box.outerHTML.slice(0, 200)}`);
          }
          assert.ok(readOpacity(glass) < 1, `the glass of ${name} fades`);
        } finally {
          tree.unmount();
        }
      }
    }
  });
});
