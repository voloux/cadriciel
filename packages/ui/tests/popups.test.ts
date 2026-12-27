import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { InputModalityController } from "@voloux/ui/core";

import {
  AvatarGroup,
  Button,
  Carousel,
  ChartSuite,
  ChatComposer,
  Checkbox,
  Combobox,
  ContextMenu,
  DataTable,
  DatePicker,
  DropdownMenu,
  HoldToConfirmButton,
  HoverCard,
  List,
  Modal,
  MultiSelect,
  PhoneInput,
  PinPad,
  Popover,
  RadioGroup,
  ReactionPicker,
  Select,
  SplitButton,
  Surface,
  SwipeableRow,
  Tooltip,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement } from "react";

const noop = (): void => {};

const FRUITS = ["Apple", "Banana", "Cherry"].map((label) => ({
  value: label.toLowerCase(),
  label,
}));

interface Page {
  readonly body: HTMLElement;
  readonly find: (testId: string) => HTMLElement;
  readonly has: (testId: string) => boolean;
}

/** Renders `element` and hands the page to `check`, which may wait for timers. */
async function withPage(
  element: ReactElement,
  check: (page: Page) => Promise<void> | void,
): Promise<void> {
  // Where the mouse rested on the page before is no longer of interest.
  InputModalityController.resetForTests();
  const tree = DomTestController.renderWeb(createElement(VolouxProvider, null, element));
  const { body } = tree.container.ownerDocument;
  const query = (testId: string): HTMLElement | null =>
    body.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  try {
    await check({
      body,
      find: (testId) => {
        const found = query(testId);
        assert.ok(found !== null, `"${testId}" is on the page`);
        return found;
      },
      has: (testId) => query(testId) !== null,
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

/** Sends an event as the browser does and returns whether a handler prevented its default. */
function send(target: Element, event: Event): boolean {
  act(() => {
    target.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

function pointer(type: string, clientX = 20, clientY = 20): PointerEvent {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    clientX,
    clientY,
    pointerId: 1,
    pointerType: "mouse",
  });
}

function mouse(type: string): MouseEvent {
  return new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 });
}

/** A click with the mouse, held for as long as people do. Returns the state while it is held. */
async function clickWithMouse<TResult>(target: HTMLElement, whileHeld: () => TResult) {
  send(target, pointer("pointerdown"));
  const keepsFocus = send(target, mouse("mousedown"));
  await wait(60);
  const held = whileHeld();
  send(target, pointer("pointerup"));
  send(target, mouse("mouseup"));
  send(target, mouse("click"));
  await wait(10);
  return { held, keepsFocus };
}

function isOpen(trigger: HTMLElement): boolean {
  return trigger.getAttribute("aria-expanded") === "true";
}

type Container = (panel: ReactElement, onUse: () => void) => ReactElement;

/** Containers that react to presses, keys, or menus, with a control inside that opens a panel. */
const CONTAINERS: Readonly<Record<string, Container>> = {
  Carousel: (panel, onUse) =>
    createElement(Carousel, {
      slides: [
        { id: "a", content: panel },
        { id: "b", content: "Two" },
      ],
      onIndexChange: onUse,
    }),
  Checkbox: (panel, onUse) =>
    createElement(Checkbox, { label: "Agree", description: panel, onCheckedChange: onUse }),
  ContextMenu: (panel, onUse) =>
    createElement(ContextMenu, {
      trigger: createElement("div", null, panel),
      items: [{ id: "edit", label: "Edit" }],
      onOpenChange: onUse,
    }),
  DataTable: (panel, onUse) =>
    createElement(DataTable<{ readonly id: string }>, {
      columns: [{ id: "name", header: "Name", renderCell: () => panel }],
      getRowId: (row) => row.id,
      gridNavigation: true,
      onSelectionChange: onUse,
      rows: [{ id: "1" }],
      selectable: true,
    }),
  List: (panel, onUse) =>
    createElement(List<{ readonly id: string }>, {
      getItemKey: (item) => item.id,
      items: [{ id: "1" }],
      onSelectionChange: onUse,
      renderItem: () => panel,
      selectionMode: "multiple",
    }),
  RadioGroup: (panel, onUse) =>
    createElement(RadioGroup, {
      label: "Plan",
      onChange: onUse,
      options: [
        { value: "a", label: "Free", description: panel },
        { value: "b", label: "Team" },
      ],
    }),
  Surface: (panel, onUse) =>
    createElement(Surface, { interactive: true, onPress: onUse, onFocusChange: onUse }, panel),
  SwipeableRow: (panel, onUse) =>
    createElement(
      SwipeableRow,
      { trailingActions: [{ id: "x", label: "Delete", onAction: onUse }] },
      panel,
    ),
};

/** What lies above the page and closes with Escape. */
const LAYERS: Readonly<Record<string, Container>> = {
  HoverCard: (content, onClose) =>
    createElement(HoverCard, {
      content,
      defaultOpen: true,
      onOpenChange: onClose,
      trigger: createElement(Button, null, "Profile"),
    }),
  Modal: (content, onClose) =>
    createElement(Modal, { defaultOpen: true, onOpenChange: onClose, title: "Settings" }, content),
  Popover: (content, onClose) =>
    createElement(
      Popover,
      { defaultOpen: true, onOpenChange: onClose, trigger: createElement(Button, null, "More") },
      content,
    ),
};

await describe("@voloux/ui popups", async () => {
  await it("keep presses, keys, and menus from the container around their control", async () => {
    const panel = createElement(
      Popover,
      { trigger: createElement(Button, null, "Open"), testId: "part" },
      createElement("p", { "data-testid": "text" }, "Plain text"),
      createElement("input", { "aria-label": "Name", "data-testid": "field" }),
    );
    for (const [name, container] of Object.entries(CONTAINERS)) {
      const uses: string[] = [];
      let current = "opening";
      const element = container(panel, () => {
        uses.push(current);
      });
      // oxlint-disable-next-line no-await-in-loop -- Every container has a page of its own.
      await withPage(element, async ({ body, find }) => {
        const opener = body.querySelector<HTMLElement>("[aria-haspopup]");
        assert.ok(opener !== null, name);
        await clickWithMouse(opener, noop);
        assert.equal(isOpen(opener), true, `the panel in a ${name} opens`);
        uses.length = 0;

        current = "press";
        await clickWithMouse(find("text"), noop);
        current = "focus";
        act(() => {
          find("field").focus();
        });
        for (const key of [" ", "Enter", "ArrowRight", "ArrowDown", "End", "a"]) {
          current = `"${key}"`;
          const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
          assert.equal(send(find("field"), event), false, `${current} is typed in a ${name}`);
        }
        current = "menu";
        send(find("text"), mouse("contextmenu"));
        assert.equal(uses.length, 0, `a ${name} hears ${uses.join(", ")} of the panel`);
        assert.equal(isOpen(opener), true);
      });
    }
  });

  await it("are never covered by a hint about the control that opens them", async () => {
    const menu = createElement(DropdownMenu, {
      trigger: createElement(Button, { testId: "opener" }, "More"),
      items: [{ id: "edit", label: "Edit" }],
      testId: "part",
    });
    const hints: Readonly<Record<string, ReactElement>> = {
      Tooltip: createElement(Tooltip, { content: "Hint", delayMs: 0, closeOnPress: false }, menu),
      HoverCard: createElement(HoverCard, { trigger: menu, content: "Hint", openDelayMs: 0 }),
    };
    for (const [name, element] of Object.entries(hints)) {
      // oxlint-disable-next-line no-await-in-loop -- Every hint has a page of its own.
      await withPage(element, async ({ body, find }) => {
        const opener = find("opener");
        const isShown = (): boolean => body.textContent.includes("Hint");
        send(opener, pointer("pointerover"));
        await wait(20);
        assert.equal(isShown(), true, `the ${name} shows`);
        await clickWithMouse(opener, noop);
        assert.equal(isOpen(opener), true);
        await wait(200);
        assert.equal(isShown(), false, `the ${name} makes room for the menu`);

        // React tells the elements around the menu's control when the mouse enters the menu.
        const item = body.querySelector('[role="menuitem"]');
        assert.ok(item !== null);
        send(item, pointer("pointerover"));
        await wait(20);
        assert.equal(isShown(), false, `the ${name} stays away`);
      });
    }
  });

  await it("lets Escape close a hint before the dialog around it", async () => {
    const closed: boolean[] = [];
    await withPage(
      createElement(
        Modal,
        {
          defaultOpen: true,
          title: "Settings",
          onOpenChange: (isStillOpen: boolean) => {
            closed.push(!isStillOpen);
          },
        },
        createElement(
          Tooltip,
          { content: "Hint", delayMs: 0, testId: "tip" },
          createElement(Button, { testId: "save" }, "Save"),
        ),
      ),
      async ({ find, has }) => {
        const save = find("save");
        act(() => {
          save.focus();
        });
        send(save, pointer("pointerover"));
        await wait(20);
        assert.equal(has("tip-content"), true);
        DomTestController.dispatchKey(save, "Escape");
        await wait(200);
        assert.equal(has("tip-content"), false);
        assert.equal(closed.length, 0, "the dialog stays open");
        DomTestController.dispatchKey(save, "Escape");
        assert.deepEqual(closed, [true]);
      },
    );
  });

  await it("keep the focus when a place beside their controls is pressed", async () => {
    await withPage(
      createElement(DatePicker, { defaultValue: "2026-12-16", testId: "date" }),
      async ({ body, find }) => {
        const opener = [...find("date").querySelectorAll("button")].at(-1);
        assert.ok(opener !== undefined);
        await clickWithMouse(opener, noop);
        const grid = body.querySelector('[role="grid"]');
        assert.ok(grid !== null);
        const { activeElement } = body.ownerDocument;
        assert.ok(grid.contains(activeElement), "the calendar has the focus");
        assert.equal(send(grid, mouse("mousedown")), true, "and keeps it");
      },
    );
  });

  await it("open when the mouse button goes down, and stay open when it is released", async () => {
    const items = [
      { id: "edit", label: "Edit" },
      { id: "share", label: "Share" },
    ];
    const selected: string[] = [];
    const onSelect = (id: string): void => {
      selected.push(id);
    };
    const cases: ReadonlyArray<readonly [string, ReactElement]> = [
      ["part-trigger", createElement(Select, { options: FRUITS, testId: "part" })],
      [
        "part-trigger",
        createElement(DropdownMenu, { trigger: "Actions", items, onSelect, testId: "part" }),
      ],
      [
        "part-trigger",
        createElement(SplitButton, {
          label: "Save",
          menuItems: items,
          onSelectMenuItem: onSelect,
          testId: "part",
        }),
      ],
    ];
    for (const [testId, element] of cases) {
      // oxlint-disable-next-line no-await-in-loop -- Every case has a page of its own.
      await withPage(element, async ({ find }) => {
        const trigger = find(testId);
        const { held } = await clickWithMouse(trigger, () => isOpen(trigger));
        assert.equal(held, true, "open while the button is held");
        assert.equal(isOpen(trigger), true, "open after the click");
        await clickWithMouse(trigger, noop);
        assert.equal(isOpen(trigger), false, "closed by the second click");
      });
    }
    assert.deepEqual(selected, [], "a click on the control picks nothing");
  });

  await it("give the keyboard to a menu that was opened with the mouse", async () => {
    await withPage(
      createElement(DropdownMenu, {
        trigger: "Actions",
        items: [{ id: "edit", label: "Edit" }],
        testId: "menu",
      }),
      async ({ body, find }) => {
        const { keepsFocus } = await clickWithMouse(find("menu-trigger"), noop);
        assert.equal(keepsFocus, true, "the button does not take the focus back from the menu");
        const focused = body.ownerDocument.activeElement;
        assert.equal(focused?.getAttribute("data-testid"), "menu-menu-item-edit");
      },
    );
  });

  await it("leave the focus where typing goes on when an option is pressed", async () => {
    const cases: ReadonlyArray<readonly [string, ReactElement, (page: Page) => void]> = [
      [
        "part-option-banana",
        createElement(Combobox, { options: FRUITS, testId: "part" }),
        ({ find }) => {
          act(() => {
            find("part-toggle").click();
          });
        },
      ],
      [
        "part-option-banana",
        createElement(MultiSelect, { options: FRUITS, testId: "part" }),
        ({ find }) => {
          act(() => {
            find("part-trigger").click();
          });
        },
      ],
      [
        "part-suggestion-ada",
        createElement(ChatComposer, {
          defaultValue: "ping @a",
          mentions: [{ id: "ada", label: "ada", trigger: "@" }],
          testId: "part",
        }),
        noop,
      ],
    ];
    for (const [optionId, element, open] of cases) {
      // oxlint-disable-next-line no-await-in-loop -- Every case has a page of its own.
      await withPage(element, (page) => {
        open(page);
        assert.equal(send(page.find(optionId), mouse("mousedown")), true, optionId);
      });
    }
  });

  await it("start the arrow keys at the selected option", async () => {
    await withPage(
      createElement(Select, { options: FRUITS, defaultValue: "cherry", testId: "fruit" }),
      ({ find }) => {
        const trigger = find("fruit-trigger");
        DomTestController.dispatchKey(trigger, "ArrowDown");
        assert.equal(trigger.getAttribute("aria-activedescendant"), find("fruit-option-cherry").id);
      },
    );
    await withPage(
      createElement(PhoneInput, { defaultCountryCode: "FR", testId: "phone" }),
      ({ find }) => {
        act(() => {
          find("phone-country-trigger").click();
        });
        const active = find("phone-country-search").getAttribute("aria-activedescendant");
        assert.ok(active?.endsWith("-FR") === true, String(active));
      },
    );
  });

  await it("close on Escape before the dialog around them does", async () => {
    const cases: ReadonlyArray<readonly [string, ReactElement]> = [
      ["part-trigger", createElement(Select, { options: FRUITS, testId: "part" })],
      ["part-trigger", createElement(MultiSelect, { options: FRUITS, testId: "part" })],
      ["part-input", createElement(Combobox, { options: FRUITS, testId: "part" })],
      [
        "part-trigger",
        createElement(SplitButton, {
          label: "Save",
          menuItems: [{ id: "copy", label: "Save a copy" }],
          testId: "part",
        }),
      ],
    ];
    for (const [testId, control] of cases) {
      const reasons: string[] = [];
      // oxlint-disable-next-line no-await-in-loop -- Every case has a page of its own.
      await withPage(
        createElement(
          Modal,
          {
            defaultOpen: true,
            onOpenChange: (_open, details) => {
              reasons.push(details?.reason ?? "none");
            },
            title: "Settings",
          },
          control,
        ),
        ({ body, find }) => {
          const trigger = find(testId);
          act(() => {
            trigger.focus();
          });
          DomTestController.dispatchKey(trigger, "ArrowDown");
          assert.equal(isOpen(trigger), true, `${testId} is open`);

          const pressEscape = (): void => {
            const focused = body.ownerDocument.activeElement;
            assert.ok(focused !== null);
            DomTestController.dispatchKey(focused, "Escape");
          };
          pressEscape();
          assert.equal(isOpen(trigger), false, `${testId} is closed`);
          assert.equal(reasons.length, 0, "the dialog is still open");
          pressEscape();
          assert.equal(reasons.length, 1, "the next press closes the dialog");
        },
      );
    }
  });

  await it("close on Escape after a press beside their controls, before what is around them", async () => {
    const controls: Readonly<Record<string, ReactElement>> = {
      AvatarGroup: createElement(AvatarGroup, {
        items: ["Ada", "Grace", "Alan"].map((name) => ({ id: name, name })),
        max: 1,
      }),
      ReactionPicker: createElement(ReactionPicker, {
        expandable: true,
        reactions: [{ id: "like", emoji: "+1", label: "Like", count: 1 }],
      }),
      SplitButton: createElement(SplitButton, {
        label: "Save",
        menuItems: [{ id: "copy", label: "Save a copy" }],
      }),
    };
    for (const [layer, render] of Object.entries(LAYERS)) {
      for (const [name, control] of Object.entries(controls)) {
        let closed = 0;
        const element = render(createElement("div", { "data-testid": "inner" }, control), () => {
          closed += 1;
        });
        // oxlint-disable-next-line no-await-in-loop -- Every case has a page of its own.
        await withPage(element, ({ body, find }) => {
          const trigger = find("inner").querySelector<HTMLElement>("[aria-haspopup]");
          assert.ok(trigger !== null);
          act(() => {
            trigger.focus();
            trigger.click();
          });
          assert.equal(isOpen(trigger), true, `${name} is open`);

          // The browser gives the focus to the nearest element around the place that can have it.
          act(() => {
            trigger.blur();
            find("inner").closest<HTMLElement>("[tabindex]")?.focus();
          });
          const pressEscape = (): void => {
            DomTestController.dispatchKey(body.ownerDocument.activeElement ?? body, "Escape");
          };
          pressEscape();
          assert.equal(isOpen(trigger), false, `${name} in a ${layer} is closed`);
          assert.equal(closed, 0, `the ${layer} around ${name} is still open`);
          assert.ok(body.ownerDocument.activeElement === trigger, `${name} has the focus`);
          pressEscape();
          assert.equal(closed, 1, `the next press closes the ${layer}`);
        });
      }
    }
  });

  await it("leave Escape to the dialog when there is nothing to close", async () => {
    const cases: ReadonlyArray<readonly [string, ReactElement, string]> = [
      ["DatePicker", createElement(DatePicker, { segmented: true }), '[role="spinbutton"]'],
      ["PinPad", createElement(PinPad), "button"],
      [
        "HoldToConfirmButton",
        createElement(HoldToConfirmButton, { onConfirm: noop }, "Delete"),
        "button:not([aria-label])",
      ],
      [
        "ChartSuite",
        createElement(ChartSuite, {
          type: "bar",
          series: [
            {
              id: "sales",
              label: "Sales",
              data: [
                { label: "Jan", value: 3 },
                { label: "Feb", value: 5 },
              ],
            },
          ],
        }),
        '[tabindex="0"]',
      ],
    ];
    for (const [name, control, selector] of cases) {
      let closed = 0;
      // oxlint-disable-next-line no-await-in-loop -- Every case has a page of its own.
      await withPage(
        createElement(
          Modal,
          {
            defaultOpen: true,
            onOpenChange: () => {
              closed += 1;
            },
            showCloseButton: false,
            title: "Settings",
          },
          control,
        ),
        ({ body }) => {
          const part = body.querySelector(`[role="dialog"] ${selector}`);
          assert.ok(part !== null, `${name} has ${selector}`);
          DomTestController.dispatchKey(part, "Escape");
          assert.equal(closed, 1, name);
        },
      );
    }
  });

  await it("follow the mouse and the Tab key in the suggestions of a message", async () => {
    await withPage(
      createElement(ChatComposer, {
        defaultValue: "ping @a",
        mentions: [
          { id: "ada", label: "ada", trigger: "@" },
          { id: "avery", label: "avery", trigger: "@" },
        ],
        testId: "chat",
      }),
      ({ find, has }) => {
        const input = find("chat-input");
        const second = find("chat-suggestion-avery");
        send(second, pointer("pointerover"));
        send(second, mouse("mouseover"));
        assert.equal(input.getAttribute("aria-activedescendant"), second.id);

        const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
        assert.equal(send(input, tab), false, "the focus moves on");
        assert.equal(has("chat-suggestions"), false);
      },
    );
  });

  await it("close a hover card when the mouse stops just beside its trigger", async () => {
    await withPage(
      createElement(HoverCard, {
        trigger: createElement("button", { type: "button" }, "Ada"),
        content: "Profile",
        openDelayMs: 0,
        closeDelayMs: 20,
        testId: "card",
      }),
      async ({ body, find }) => {
        const trigger = find("card-trigger");
        send(trigger, pointer("pointerover"));
        send(trigger, mouse("mouseover"));
        await wait(30);
        assert.ok(body.textContent.includes("Profile"));
        send(trigger, pointer("pointerout", 19, 19));
        send(trigger, mouse("mouseout"));
        await wait(600);
        assert.ok(!body.textContent.includes("Profile"));
      },
    );
  });

  await it("edit a table cell with the keyboard, and commit it once or not at all", async () => {
    const commits: string[] = [];
    await withPage(
      createElement(DataTable<{ readonly id: string; readonly name: string }>, {
        columns: [{ id: "name", header: "Name", editable: true }],
        getRowId: (row) => row.id,
        gridNavigation: true,
        onCellCommit: (rowId, columnId, value) => {
          commits.push(`${rowId}.${columnId}=${value}`);
        },
        rows: [{ id: "1", name: "Ada" }],
      }),
      ({ body }) => {
        const startEditing = (): HTMLInputElement => {
          const cell = body.querySelector<HTMLElement>('[role="gridcell"]');
          assert.ok(cell !== null);
          act(() => {
            cell.focus();
          });
          DomTestController.dispatchKey(cell, "F2");
          const field = body.querySelector("input");
          assert.ok(field !== null);
          assert.ok(body.ownerDocument.activeElement === field, "typing goes into the cell");
          return field;
        };
        DomTestController.dispatchKey(startEditing(), "Escape");
        assert.equal(body.querySelector("input") === null, true);
        assert.deepEqual(commits, []);

        DomTestController.dispatchKey(startEditing(), "Enter");
        assert.deepEqual(commits, ["1.name=Ada"]);
      },
    );
  });
});
