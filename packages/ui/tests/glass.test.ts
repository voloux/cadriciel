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
  Breadcrumbs,
  Coachmark,
  CommandPalette,
  CommentThread,
  ContextMenu,
  DropdownMenu,
  FloatingActionButton,
  HoverCard,
  Modal,
  Popover,
  ReactionPicker,
  Select,
  Toast,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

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

/** Glass only shows what is behind it, blurred, while nothing around it fades. */
function assertBlurred(when: string): void {
  const surfaces = [...document.querySelectorAll<HTMLElement>(GLASS)].filter(
    // What lies inside of another glass surface only sees the color of that one.
    (surface) => surface.parentElement?.closest(GLASS) === null,
  );
  assert.ok(
    surfaces.some(({ style }) => style.animation.startsWith("vx-") || style.opacity === "0"),
    `${when}: the surface moves or fades by itself`,
  );
  for (const surface of surfaces) {
    let box = surface.parentElement;
    while (box?.style.backdropFilter === "") {
      assert.equal(box.style.animation, "", `${when}: ${box.outerHTML.slice(0, 200)}`);
      assert.ok(["", "1"].includes(box.style.opacity), `${when}: ${box.outerHTML.slice(0, 200)}`);
      box = box.parentElement;
    }
  }
}

await describe("Glass", async () => {
  for (const [name, panel] of Object.entries(PANELS)) {
    const page = (open: boolean): ReactElement =>
      createElement(VolouxProvider, { config: { preset: "frosted-acrylic" } }, panel(open));
    // oxlint-disable-next-line no-await-in-loop -- the tests share one document
    await it(`is blurred while it appears and goes away: ${name}`, () => {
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
    });
  }
});
