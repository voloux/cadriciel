import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { TextPrimitive } from "@voloux/ui/primitives";

import {
  AvatarGroup,
  Breadcrumbs,
  Calendar,
  Carousel,
  ContextMenu,
  DataTable,
  DiffViewer,
  DropdownMenu,
  InlineCode,
  Kbd,
  Lightbox,
  MapSurface,
  Pagination,
  PhoneInput,
  PinPad,
  Sidebar,
  StatCard,
  TimePicker,
  TopAppBar,
  TreeView,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

type Direction = "ltr" | "rtl";

const noop = (): void => {};
const NESTED_ITEMS = [
  { id: "copy", label: "Copy" },
  { id: "export", label: "Export", children: [{ id: "pdf", label: "PDF" }] },
];

/** Renders `element` in the given direction, clicks what `press` selects, and reads the page. */
function withDirection<TResult>(
  direction: Direction,
  element: ReactElement,
  read: (page: HTMLElement) => TResult,
  press?: string,
): TResult {
  const tree = DomTestController.renderWeb(
    createElement(VolouxProvider, { config: { layout: { direction } } }, element),
  );
  try {
    const { body } = tree.container.ownerDocument;
    if (press !== undefined) {
      act(() => {
        body.querySelector<HTMLElement>(press)?.click();
      });
    }
    return read(body);
  } finally {
    tree.unmount();
  }
}

/** The side of the screen that each arrow points to, in the order of the page. */
function readArrows(page: HTMLElement): readonly string[] {
  return [...page.querySelectorAll<SVGElement>("[data-vx-icon]")].flatMap((icon) => {
    const side = /(?:^|-)(?<side>left|right)(?:$|-)/u.exec(icon.getAttribute("data-vx-icon") ?? "")
      ?.groups?.side;
    if (side === undefined) {
      return [];
    }
    let isMirrored = false;
    for (let node: Element | null = icon; node !== null; node = node.parentElement) {
      const transform = node.getAttribute("style") ?? "";
      if (/scaleX\(-1\)|scale\(-1,/u.test(transform)) {
        isMirrored = !isMirrored;
      }
    }
    if (!isMirrored) {
      return [side];
    }
    return [side === "left" ? "right" : "left"];
  });
}

/** How the arrow of an open table row is turned. */
function readTurn(page: HTMLElement): string {
  const toggle = page.querySelector('[aria-expanded="true"]');
  assert.ok(toggle !== null);
  return (toggle.querySelector("svg")?.getAttribute("style") ?? "") + toggle.innerHTML;
}

/** The part of a clock that has the focus after `key` is pressed in the hours. */
function clockPartAfter(direction: Direction, key: string): string {
  return withDirection(
    direction,
    createElement(TimePicker, { hours: 9, minutes: 30, hourFormat: "24" }),
    (page) => {
      const [hours, minutes] = page.querySelectorAll<HTMLElement>('[role="spinbutton"]');
      assert.ok(hours !== undefined && minutes !== undefined);
      act(() => {
        hours.focus();
      });
      DomTestController.dispatchKey(hours, key);
      return minutes.contains(page.ownerDocument.activeElement) ? "minutes" : "hours";
    },
  );
}

/** The innermost direction around the element that shows exactly `text`. */
function directionOfText(page: HTMLElement, text: string): string | null {
  const found = [...page.querySelectorAll("*")].findLast(
    (node) => node.textContent.trim() === text,
  );
  assert.ok(found !== undefined, `"${text}" is on the page`);
  return found.closest("[dir]")?.getAttribute("dir") ?? null;
}

await describe("@voloux/ui from right to left", async () => {
  await it("points every arrow to the other side, exactly once", () => {
    const cases: ReadonlyArray<readonly [string, ReactElement]> = [
      [
        "Breadcrumbs",
        createElement(Breadcrumbs, {
          items: [
            { id: "a", label: "Home" },
            { id: "b", label: "Reports" },
          ],
        }),
      ],
      ["Pagination", createElement(Pagination, { page: 4, totalPages: 9, onPageChange: noop })],
      [
        "Sidebar",
        createElement(Sidebar, {
          sections: [{ id: "main", items: [{ id: "home", label: "Home" }] }],
          showCollapseToggle: true,
        }),
      ],
      ["TopAppBar", createElement(TopAppBar, { title: "Inbox", onBack: noop })],
      [
        "Carousel",
        createElement(Carousel, {
          slides: [
            { id: "1", content: "One" },
            { id: "2", content: "Two" },
            { id: "3", content: "Three" },
          ],
          initialIndex: 1,
        }),
      ],
      ["Calendar", createElement(Calendar, { defaultValue: "2026-03-10" })],
      [
        "DropdownMenu",
        createElement(DropdownMenu, {
          trigger: "Menu",
          items: NESTED_ITEMS,
          defaultOpen: true,
          testId: "menu",
        }),
      ],
      [
        "ContextMenu",
        createElement(ContextMenu, { trigger: "Area", items: NESTED_ITEMS, defaultOpen: true }),
      ],
      [
        "TreeView",
        createElement(TreeView, {
          nodes: [{ id: "src", label: "src", children: [{ id: "index", label: "index.ts" }] }],
        }),
      ],
      [
        "Lightbox",
        createElement(Lightbox, {
          items: [
            { id: "1", src: "/1.jpg", alt: "First" },
            { id: "2", src: "/2.jpg", alt: "Second" },
            { id: "3", src: "/3.jpg", alt: "Third" },
          ],
          defaultOpen: true,
          initialIndex: 1,
        }),
      ],
    ];
    for (const [name, element] of cases) {
      const ltr = withDirection("ltr", element, readArrows);
      const rtl = withDirection("rtl", element, readArrows);
      if (name !== "ContextMenu") {
        assert.ok(ltr.length > 0, `${name} shows arrows`);
      }
      assert.deepEqual(
        rtl,
        ltr.map((side) => (side === "left" ? "right" : "left")),
        name,
      );
    }
  });

  await it("turns the arrow of an open row down from either side", () => {
    const table = createElement(DataTable<{ readonly id: string }>, {
      columns: [{ id: "id", header: "Name" }],
      rows: [{ id: "a" }],
      getRowId: (row) => row.id,
      renderExpandedRow: (row) => `Details of ${row.id}`,
      testId: "table",
    });
    const press = '[aria-expanded="false"]';
    assert.match(withDirection("ltr", table, readTurn, press), /rotate\(90deg\)/u);
    assert.match(withDirection("rtl", table, readTurn, press), /rotate\(-90deg\)/u);
  });

  await it("keeps codes, clocks, and signed numbers in their own order", () => {
    const cases: ReadonlyArray<readonly [string, ReactElement, string]> = [
      ["PhoneInput", createElement(PhoneInput, { defaultCountryCode: "US" }), "+1"],
      [
        "AvatarGroup",
        createElement(AvatarGroup, {
          items: ["Ada", "Ben", "Cleo", "Dina"].map((name) => ({ id: name, name })),
          max: 2,
        }),
        "+2",
      ],
      ["InlineCode", createElement(InlineCode, null, "--flag=1"), "--flag=1"],
      // A line number, which stays to the left of its line.
      ["DiffViewer", createElement(DiffViewer, { before: "a\nb\nc", after: "a\nb\nd" }), "3"],
      [
        "MapSurface",
        createElement(MapSurface, {
          center: { lat: -33.8688, lng: 151.2093 },
          markers: [{ id: "syd", label: "Sydney", lat: -33.8688, lng: 151.2093 }],
          selectedMarkerId: "syd",
        }),
        "-33.8688, 151.2093",
      ],
      [
        "DropdownMenu",
        createElement(DropdownMenu, {
          trigger: "Menu",
          items: [{ id: "new", label: "New", shortcut: "⌘+N" }],
          defaultOpen: true,
        }),
        "⌘+N",
      ],
    ];
    for (const [name, element, text] of cases) {
      assert.equal(
        withDirection("rtl", element, (page) => directionOfText(page, text)),
        "ltr",
        name,
      );
    }

    const keptWhole: ReadonlyArray<readonly [string, ReactElement, string]> = [
      ["Kbd", createElement(Kbd, { keys: ["Ctrl", "K"], testId: "part" }), '[data-testid="part"]'],
      ["TimePicker", createElement(TimePicker, { hours: 9, minutes: 30 }), '[role="spinbutton"]'],
      ["PinPad", createElement(PinPad, { testId: "part" }), '[data-testid="part"]'],
    ];
    for (const [name, element, selector] of keptWhole) {
      const direction = withDirection("rtl", element, (page) =>
        page.querySelector(selector)?.closest("[dir]")?.getAttribute("dir"),
      );
      assert.equal(direction, "ltr", name);
    }
  });

  await it("lets words of the application follow their own language", () => {
    const delta = withDirection(
      "rtl",
      createElement(StatCard, { label: "Revenue", value: "$48k", delta: "+12%" }),
      (page) => directionOfText(page, "+12%"),
    );
    assert.equal(delta, "auto");
    assert.equal(
      withDirection("rtl", createElement(TextPrimitive, { dir: "auto" }, "Ada"), (page) =>
        directionOfText(page, "Ada"),
      ),
      "auto",
    );
  });

  await it("moves the parts of a clock with the arrow keys as they are on screen", () => {
    assert.equal(clockPartAfter("ltr", "ArrowRight"), "minutes");
    assert.equal(clockPartAfter("rtl", "ArrowRight"), "minutes");
  });
});
