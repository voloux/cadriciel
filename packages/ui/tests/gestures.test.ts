import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { InputModalityController } from "../dist/core/index.js";
import {
  Accordion,
  Button,
  Card,
  Carousel,
  Checkbox,
  ColorPicker,
  CurrencyInput,
  DatePicker,
  Drawer,
  DropdownMenu,
  DurationPicker,
  FileUpload,
  IconButton,
  KanbanBoard,
  Link,
  List,
  MapSurface,
  Modal,
  MultiSelect,
  NotificationCenter,
  NumberInput,
  Popover,
  RadioGroup,
  RangeSlider,
  ScheduleView,
  SegmentedControl,
  Select,
  SignaturePad,
  Slider,
  SortableList,
  SwipeableRow,
  Switch,
  Tabs,
  TagInput,
  TimePicker,
  ToggleButton,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

const noop = (): void => {};

const ACROSS: Point = { x: 60, y: 0 };
const BACK: Point = { x: -60, y: 0 };
const UP: Point = { x: 0, y: -60 };
const DOWN: Point = { x: 0, y: 60 };

type PointerKind = "mouse" | "touch";

interface Point {
  readonly x: number;
  readonly y: number;
}

/** Renders `element` and hands a function to `check` that finds parts of the page by test id. */
async function withPage(
  element: ReactElement,
  check: (find: (testId: string) => HTMLElement) => Promise<void> | void,
): Promise<void> {
  const tree = DomTestController.renderWeb(createElement(VolouxProvider, null, element));
  const { body } = tree.container.ownerDocument;
  try {
    await check((testId) => {
      const found = body.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
      assert.ok(found !== null, `"${testId}" is on the page`);
      return found;
    });
  } finally {
    tree.unmount();
  }
}

async function wait(ms: number): Promise<void> {
  await act(async () => {
    await new Promise<void>((resolve) => {
      setTimeout(resolve, ms);
    });
  });
}

/** Sends a pointer event as the browser does. */
function send(target: Element, type: string, at: Point, kind: PointerKind, button = 0): void {
  act(() => {
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        button,
        buttons: type === "pointerup" ? 0 : Math.max(1, button),
        clientX: at.x,
        clientY: at.y,
        pointerId: 1,
        pointerType: kind,
      }),
    );
  });
}

/** Presses `target`, moves in steps, and releases. The events after the press go to the captor. */
function drag(target: HTMLElement, by: Point, kind: PointerKind = "touch", button = 0): void {
  const start = { x: 200, y: 200 };
  const { captor, restore } = trackCapture(target);
  try {
    send(target, "pointerdown", start, kind, button);
    for (const part of [0.1, 0.4, 0.7, 1]) {
      const at = { x: start.x + by.x * part, y: start.y + by.y * part };
      send(captor(), "pointermove", at, kind, button);
    }
    send(captor(), "pointerup", { x: start.x + by.x, y: start.y + by.y }, kind, button);
  } finally {
    restore();
  }
}

/** Sends the click with which browsers end a drag with the mouse. */
function clickAfterDrag(captor: HTMLElement): void {
  const click = new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 });
  Object.defineProperty(click, "isTrusted", { value: true });
  act(() => {
    captor.dispatchEvent(click);
  });
}

/** Touches `target` and lets go. Returns whether the browser still does what it does by default. */
function tap(target: Element): boolean {
  const at = { x: 200, y: 200 };
  send(target, "pointerdown", at, "touch");
  send(target, "pointerup", at, "touch");
  const click = new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 });
  act(() => {
    target.dispatchEvent(click);
  });
  return !click.defaultPrevented;
}

const CHOICES = ["one", "two"].map((value) => ({ value, label: value }));

/** Controls that report each use, with the part that a finger taps. */
const TAPPED: Readonly<Record<string, readonly [string, (onUse: () => void) => ReactElement]>> = {
  Accordion: [
    "button",
    (onUse) =>
      createElement(Accordion, {
        items: [{ id: "one", title: "One", content: "One" }],
        onOpenChange: onUse,
      }),
  ],
  Button: ["button", (onUse) => createElement(Button, { onPress: onUse }, "Save")],
  Card: ["button", (onUse) => createElement(Card, { ariaLabel: "Open", onPress: onUse }, "Text")],
  Checkbox: [
    '[role="checkbox"]',
    (onUse) => createElement(Checkbox, { label: "Agree", onCheckedChange: onUse }),
  ],
  IconButton: [
    "button",
    (onUse) => createElement(IconButton, { ariaLabel: "Edit", icon: "pencil", onPress: onUse }),
  ],
  RadioGroup: [
    '[role="radio"]',
    (onUse) => createElement(RadioGroup, { label: "Size", options: CHOICES, onChange: onUse }),
  ],
  SegmentedControl: [
    '[aria-checked="false"]',
    (onUse) =>
      createElement(SegmentedControl, {
        ariaLabel: "Size",
        defaultValue: "one",
        options: CHOICES,
        onChange: onUse,
      }),
  ],
  Switch: [
    '[role="switch"]',
    (onUse) => createElement(Switch, { label: "Sound", onCheckedChange: onUse }),
  ],
  Tabs: [
    '[aria-selected="false"]',
    (onUse) =>
      createElement(Tabs, {
        items: CHOICES.map((choice) => ({ ...choice, content: choice.label })),
        defaultValue: "one",
        onChange: onUse,
      }),
  ],
  ToggleButton: ["button", (onUse) => createElement(ToggleButton, { onPressedChange: onUse }, "B")],
};

/** Controls that open a panel. */
const OPENED: Readonly<Record<string, ReactElement>> = {
  DatePicker: createElement(DatePicker, { ariaLabel: "Day" }),
  DropdownMenu: createElement(DropdownMenu, {
    items: [{ id: "edit", label: "Edit" }],
    trigger: createElement(Button, null, "More"),
  }),
  Popover: createElement(Popover, { trigger: createElement(Button, null, "Details") }, "Text"),
  Select: createElement(Select, { ariaLabel: "Size", options: CHOICES }),
};

/** Gives all elements a size, which the test page does not compute. Returns how to undo it. */
function giveElementsSize({ width, height }: { width: number; height: number }): () => void {
  // The class only exists while there is a page, but all pages share it.
  const page = DomTestController.renderWeb(createElement("div"));
  const { prototype } = HTMLElement;
  page.unmount();
  const rect = { x: 0, y: 0, left: 0, top: 0, right: width, bottom: height, width, height };
  Object.defineProperty(prototype, "getBoundingClientRect", {
    configurable: true,
    value: () => rect,
  });
  return () => {
    Reflect.deleteProperty(prototype, "getBoundingClientRect");
  };
}

/** Follows which element has captured the pointer, as browsers send all events there. */
function trackCapture(pressed: HTMLElement): {
  readonly captor: () => HTMLElement;
  readonly restore: () => void;
} {
  const capture = { element: pressed };
  const elements: HTMLElement[] = [];
  for (let node: HTMLElement | null = pressed; node !== null; node = node.parentElement) {
    elements.push(node);
  }
  for (const element of elements) {
    Object.assign(element, {
      setPointerCapture: () => {
        capture.element = element;
      },
      hasPointerCapture: () => capture.element === element,
      releasePointerCapture: noop,
    });
  }
  return {
    captor: () => capture.element,
    restore: () => {
      for (const element of elements) {
        for (const name of ["setPointerCapture", "hasPointerCapture", "releasePointerCapture"]) {
          Reflect.deleteProperty(element, name);
        }
      }
    },
  };
}

function tabsWith(content: ReactElement, log: string[]): ReactElement {
  return createElement(Tabs, {
    items: ["one", "two", "three"].map((value) => ({ value, label: value, content })),
    defaultValue: "one",
    swipeable: true,
    testId: "tabs",
    onChange: (value: string) => {
      log.push(`tab ${value}`);
    },
  });
}

function rowWith(content: ReactElement, log: string[]): ReactElement {
  return createElement(
    SwipeableRow,
    {
      testId: "row",
      trailingActions: [
        {
          id: "delete",
          label: "Delete",
          onAction: () => {
            log.push("delete");
          },
        },
      ],
    },
    content,
  );
}

await describe("gestures", async () => {
  await it("leaves a drag to the control inside of a container that can be swiped", async () => {
    const log: string[] = [];
    const slider = createElement(Slider, { defaultValue: 50, testId: "slider", onChange: noop });
    await withPage(tabsWith(slider, log), (find) => {
      drag(find("slider-track"), { x: -160, y: 0 });
      assert.deepEqual(log, [], "the slider was dragged, not the panel");
      drag(find("tabs-panel-one"), { x: -160, y: 0 });
      assert.deepEqual(log, ["tab two"]);
    });
  });

  await it("lets the innermost of two containers have the swipe", async () => {
    const log: string[] = [];
    const text = createElement("div", { "data-testid": "content" });
    await withPage(tabsWith(rowWith(text, log), log), (find) => {
      drag(find("content"), { x: -160, y: 0 });
      assert.deepEqual(log, ["delete"]);
    });

    const slides = ["a", "b"].map((id) => ({
      id,
      content: createElement("div", { "data-testid": `slide-${id}` }),
    }));
    const carousel = createElement(Carousel, {
      slides,
      onIndexChange: (index: number) => {
        log.push(`slide ${String(index)}`);
      },
    });
    await withPage(tabsWith(carousel, log), (find) => {
      drag(find("slide-a"), { x: -160, y: 0 });
      assert.deepEqual(log, ["delete", "slide 1"]);
    });
  });

  await it("swipes rows whose whole content is a button, and does not press it", async () => {
    const log: string[] = [];
    const button = createElement(
      Button,
      {
        testId: "open",
        onPress: () => {
          log.push("open");
        },
      },
      "Open message",
    );
    await withPage(rowWith(button, log), async (find) => {
      for (const kind of ["touch", "mouse"] as const) {
        drag(find("open"), { x: -160, y: 0 }, kind);
        clickAfterDrag(find("open"));
        // oxlint-disable-next-line no-await-in-loop -- The second drag starts after the first ends.
        await wait(5);
      }
      assert.deepEqual(log, ["delete", "delete"]);

      act(() => {
        find("open").click();
      });
      assert.deepEqual(log, ["delete", "delete", "open"], "later presses count again");
    });
  });

  await it("presses nothing around something that is dragged", async () => {
    const items = ["a", "b"].map((id) => ({ id, label: id }));
    const dragged: Readonly<Record<string, ReactElement>> = {
      "list-item-a": createElement(SortableList, { items, testId: "list", onReorder: noop }),
      "board-card-a": createElement(KanbanBoard, {
        columns: [{ id: "todo", title: "To do", cards: [{ id: "a", title: "Card" }] }],
        testId: "board",
        onMoveCard: noop,
      }),
      "slider-track": createElement(Slider, { defaultValue: 50, testId: "slider" }),
    };
    for (const [testId, element] of Object.entries(dragged)) {
      let presses = 0;
      const around = createElement(
        "div",
        {
          onClick: () => {
            presses += 1;
          },
        },
        element,
      );
      // oxlint-disable-next-line no-await-in-loop -- One page at a time.
      await withPage(around, (find) => {
        drag(find(testId), { x: 0, y: 40 }, "mouse");
        clickAfterDrag(find(testId));
        assert.equal(presses, 0, `${testId} was dragged`);
        drag(find(testId), { x: 0, y: 0 }, "mouse");
        clickAfterDrag(find(testId));
        assert.equal(presses, 1, `${testId} was clicked`);
      });
    }
  });

  await it("leaves a press beside a control to it, in a card and in a row", async () => {
    const terms = createElement("span", null, "I agree to the ", createElement("a", { href: "#" }));
    const pressed: Readonly<Record<string, ReactElement>> = {
      "slider-track": createElement(Slider, { testId: "slider" }),
      "range-track": createElement(RangeSlider, { testId: "range" }),
      "number-scrub": createElement(NumberInput, { scrubbable: true, testId: "number" }),
      "currency-scrub": createElement(CurrencyInput, { scrubbable: true, testId: "currency" }),
      "select-chip-one": createElement(MultiSelect, {
        defaultValue: ["one"],
        options: CHOICES,
        testId: "select",
      }),
      "tags-chip-one": createElement(TagInput, { defaultTags: ["one"], testId: "tags" }),
      terms: createElement(Checkbox, {
        label: createElement("span", { "data-testid": "terms" }, terms),
      }),
    };
    for (const [testId, control] of Object.entries(pressed)) {
      const log: string[] = [];
      const around: readonly ReactElement[] = [
        createElement(Card, { ariaLabel: "Open", onPress: () => log.push("card") }, control),
        createElement(List<string>, {
          ariaLabel: "Rows",
          getItemKey: (key: string) => key,
          items: ["a"],
          renderItem: () => control,
          selectionMode: "multiple",
          onSelectionChange: () => {
            log.push("row");
          },
        }),
      ];
      for (const element of around) {
        // oxlint-disable-next-line no-await-in-loop -- One page at a time.
        await withPage(element, (find) => {
          tap(find(testId));
        });
      }
      assert.deepEqual(log, [], testId);
    }
  });

  await it("lets the mouse select text where a finger swipes", async () => {
    const closed: boolean[] = [];
    const dialog = createElement(
      Drawer,
      {
        defaultOpen: true,
        side: "start",
        title: "Terms",
        testId: "drawer",
        onOpenChange: (open: boolean) => {
          closed.push(!open);
        },
      },
      createElement("p", { "data-testid": "text" }, "Some terms that people copy"),
    );
    await withPage(dialog, (find) => {
      drag(find("text"), { x: -300, y: 0 }, "mouse");
      assert.deepEqual(closed, []);
      drag(find("text"), { x: -300, y: 0 }, "touch");
      assert.deepEqual(closed, [true]);
    });
  });

  await it("picks items up after a long press, and by their grip at once", async () => {
    const orders: string[] = [];
    const list = createElement(SortableList, {
      items: ["a", "b", "c"].map((id) => ({ id, label: id })),
      testId: "list",
      onReorder: (items: ReadonlyArray<{ readonly id: string }>) => {
        orders.push(items.map((item) => item.id).join(""));
      },
    });
    const config = { interaction: { gestures: { longPressDelayMs: 200 } } };
    await withPage(createElement(VolouxProvider, { config }, list), async (find) => {
      for (const [index, id] of ["a", "b", "c"].entries()) {
        Object.defineProperty(find(`list-item-${id}`), "getBoundingClientRect", {
          value: () => ({
            left: 0,
            right: 300,
            top: 180 + index * 50,
            bottom: 220 + index * 50,
            width: 300,
            height: 40,
          }),
        });
      }
      drag(find("list-item-a"), { x: 0, y: 120 });
      assert.deepEqual(orders, [], "a finger that moves at once scrolls the page");

      drag(find("list-grip-a"), { x: 0, y: 120 });
      assert.deepEqual(orders, ["bca"]);

      send(find("list-item-b"), "pointerdown", { x: 200, y: 250 }, "touch");
      await wait(240);
      send(find("list-item-b"), "pointermove", { x: 200, y: 185 }, "touch");
      send(find("list-item-b"), "pointerup", { x: 200, y: 185 }, "touch");
      assert.equal(orders.length, 2);
    });
  });

  await it("reorders files with a finger after a long press", async () => {
    const orders: string[] = [];
    const upload = createElement(FileUpload, {
      files: ["a", "b", "c"].map((id) => ({
        id,
        name: `${id}.pdf`,
        size: 10,
        progress: 100,
        status: "complete" as const,
      })),
      testId: "files",
      onReorderFiles: (files: ReadonlyArray<{ readonly id: string }>) => {
        orders.push(files.map((file) => file.id).join(""));
      },
    });
    const config = { interaction: { gestures: { longPressDelayMs: 200 } } };
    await withPage(createElement(VolouxProvider, { config }, upload), async (find) => {
      const rows = ["a", "b", "c"].map((id) => {
        const row = find(`files-file-${id}`).closest<HTMLElement>('[role="listitem"]');
        assert.ok(row !== null);
        return row;
      });
      for (const [index, row] of rows.entries()) {
        Object.defineProperty(row, "getBoundingClientRect", {
          value: () => ({ left: 0, top: index * 50, width: 300, height: 50 }),
        });
      }
      const [first] = rows;
      assert.ok(first !== undefined);

      send(first, "pointerdown", { x: 10, y: 25 }, "touch");
      send(first, "pointermove", { x: 10, y: 80 }, "touch");
      await wait(240);
      send(first, "pointermove", { x: 10, y: 140 }, "touch");
      send(first, "pointerup", { x: 10, y: 140 }, "touch");
      assert.deepEqual(orders, [], "a finger that moves at once scrolls the page");

      send(first, "pointerdown", { x: 10, y: 25 }, "touch");
      await wait(240);
      send(first, "pointermove", { x: 10, y: 80 }, "touch");
      send(first, "pointerup", { x: 10, y: 80 }, "touch");
      assert.deepEqual(orders, ["bac"]);
    });
  });

  await it("drags with the main button of a mouse only", async () => {
    const log: string[] = [];
    const report = (value: unknown): void => {
      log.push(JSON.stringify(value));
    };
    const options = ["a", "b", "c"].map((value) => ({ value, label: value }));
    const event = { id: "e", title: "Standup", startMinutes: 540, endMinutes: 600, dayIndex: 0 };
    const controls: ReadonlyArray<readonly [ReactElement, string, Point]> = [
      [createElement(Slider, { testId: "s", ariaLabel: "S", onChange: report }), "s-thumb", ACROSS],
      [
        createElement(RangeSlider, { testId: "r", ariaLabel: "R", onChange: report }),
        "r-thumb-start",
        BACK,
      ],
      [
        createElement(NumberInput, { testId: "n", defaultValue: 1, onChange: report }),
        "n-scrub",
        ACROSS,
      ],
      [createElement(DurationPicker, { testId: "d", onChange: report }), "d-hours", UP],
      [createElement(TimePicker, { testId: "t", onChange: report }), "t-hours", UP],
      [
        createElement(SegmentedControl, {
          testId: "g",
          options,
          defaultValue: "c",
          onChange: report,
        }),
        "g-option-a",
        ACROSS,
      ],
      [createElement(ColorPicker, { testId: "c", onChange: report }), "c-plane", ACROSS],
      [createElement(SignaturePad, { testId: "p", onChange: report }), "p-canvas", ACROSS],
      [
        createElement(MapSurface, {
          testId: "m",
          center: { lat: 10, lng: 10 },
          onCenterChange: report,
        }),
        "m-canvas",
        ACROSS,
      ],
      [
        createElement(ScheduleView, {
          testId: "w",
          view: "day",
          events: [event],
          onMoveEvent: report,
        }),
        "w-event-e",
        DOWN,
      ],
    ];
    const restore = giveElementsSize({ width: 200, height: 40 });
    try {
      for (const [element, target, by] of controls) {
        for (const button of [2, 0]) {
          log.length = 0;
          // oxlint-disable-next-line no-await-in-loop -- one page after the other
          await withPage(element, (find) => {
            drag(find(target), by, "mouse", button);
          });
          assert.equal(log.length > 0, button === 0, `${target} with button ${button}`);
        }
      }
    } finally {
      restore();
    }
  });

  await it("tells the browser which touches a component handles", async () => {
    const swipes = createElement(
      "div",
      null,
      createElement(Carousel, {
        slides: ["a", "b"].map((id) => ({ id, content: id })),
        testId: "carousel",
      }),
      createElement(KanbanBoard, {
        columns: [{ id: "todo", title: "To do", cards: [{ id: "card", title: "Card" }] }],
        testId: "board",
        onMoveCard: noop,
      }),
    );
    await withPage(swipes, (find) => {
      const track = find("carousel").querySelector<HTMLElement>('[style*="touch-action"]');
      assert.equal(track?.style.touchAction, "pan-y pinch-zoom");
      const card = find("board-card-card");
      assert.equal(card.style.touchAction, "", "the board scrolls until a card is picked up");
      assert.equal(card.style.userSelect, "none");
    });
    const config = { interaction: { dragAndDrop: { touchLongPressToDrag: false } } };
    await withPage(createElement(VolouxProvider, { config }, swipes), (find) => {
      assert.equal(find("board-card-card").style.touchAction, "none");
    });
    const off = { interaction: { gestures: { enabled: false } } };
    await withPage(createElement(VolouxProvider, { config: off }, swipes), (find) => {
      assert.equal(find("carousel").querySelector('[style*="touch-action"]'), null);
    });
  });
});

await describe("taps", async () => {
  await it("uses a control once with each tap", async () => {
    for (const [name, [selector, create]] of Object.entries(TAPPED)) {
      let uses = 0;
      const control = create(() => {
        uses += 1;
      });
      // oxlint-disable-next-line no-await-in-loop -- Each control has a page of its own.
      await withPage(createElement("div", { "data-testid": "page" }, control), (find) => {
        const target = find("page").querySelector(selector);
        assert.ok(target !== null, `${name} is on the page`);
        tap(target);
        assert.equal(uses, 1, `${name} reacts once`);
      });
    }
    InputModalityController.resetForTests();
  });

  await it("follows links", async () => {
    const link = createElement(Link, { href: "#terms", testId: "terms" }, "Terms");
    await withPage(link, (find) => {
      assert.equal(tap(find("terms")), true);
    });
    InputModalityController.resetForTests();
  });

  await it("opens a panel with one tap and closes it with the next", async () => {
    for (const [name, control] of Object.entries(OPENED)) {
      // oxlint-disable-next-line no-await-in-loop -- Each control has a page of its own.
      await withPage(createElement("div", { "data-testid": "page" }, control), async (find) => {
        const trigger = (): Element => {
          const found = find("page").querySelector("button[aria-haspopup], button[aria-expanded]");
          assert.ok(found !== null, `${name} has a trigger`);
          return found;
        };
        for (const state of ["true", "false", "true"]) {
          tap(trigger());
          // oxlint-disable-next-line no-await-in-loop -- The next tap comes after this one.
          await wait(20);
          assert.equal(trigger().getAttribute("aria-expanded"), state, name);
        }
      });
    }
    InputModalityController.resetForTests();
  });
});

await describe("areas that scroll", async () => {
  await it("keeps the content of long dialogs at its size", async () => {
    for (const [component, testId] of [
      [Modal, "modal"],
      [Drawer, "drawer"],
    ] as const) {
      const dialog = createElement(
        component,
        { defaultOpen: true, title: "Photo", testId },
        createElement("div", { "data-testid": "photo", style: { height: 240 } }),
      );
      // oxlint-disable-next-line no-await-in-loop -- Each dialog has a page of its own.
      await withPage(dialog, (find) => {
        const content = find("photo").parentElement;
        assert.equal(content?.getAttribute("data-vx-scroll-column"), "true");
      });
    }
  });

  await it("scrolls the notifications below the header where their height is limited", async () => {
    let refreshes = 0;
    const center = createElement(NotificationCenter, {
      items: ["a", "b"].map((id) => ({ id, title: id, timestamp: "2m", read: false })),
      testId: "news",
      style: { height: 300 },
      onRefresh: () => {
        refreshes += 1;
      },
    });
    await withPage(center, (find) => {
      const list = find("news-list");
      assert.equal(list.style.overflowY, "auto");
      assert.equal(list.style.minHeight, "0");
      const [content] = list.children;
      assert.ok(content instanceof HTMLElement);

      list.scrollTop = 40;
      act(() => {
        list.dispatchEvent(new Event("scroll"));
      });
      drag(content, { x: 0, y: 200 });
      assert.equal(refreshes, 0, "the list is not at its top");

      list.scrollTop = 0;
      act(() => {
        list.dispatchEvent(new Event("scroll"));
      });
      drag(content, { x: 0, y: 200 });
      assert.equal(refreshes, 1);
    });
  });
});
