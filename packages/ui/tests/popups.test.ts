import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  ChartSuite,
  ChatComposer,
  Combobox,
  DataTable,
  DatePicker,
  DropdownMenu,
  HoldToConfirmButton,
  HoverCard,
  Modal,
  MultiSelect,
  PhoneInput,
  PinPad,
  Select,
  SplitButton,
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

await describe("@voloux/ui popups", async () => {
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
