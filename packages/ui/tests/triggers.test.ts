import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  Avatar,
  Button,
  Collapsible,
  DropdownMenu,
  HoverCard,
  IconButton,
  Link,
  Popover,
  Tooltip,
  VolouxProvider,
} from "../dist/index.js";

import type { ReactElement, ReactNode } from "react";

interface OwnButtonProps {
  readonly onClick?: () => void;
}

/** Hands on the press, but none of the attributes. */
function ownButton(props: OwnButtonProps): ReactElement {
  return createElement("button", { type: "button", onClick: props.onClick }, "Own button");
}

function ownRow(): ReactElement {
  return createElement("b", null, "Own row");
}

/** Keeps everything it is given to itself. */
function silentButton(): ReactElement {
  return createElement(Button, null, "Silent");
}

const TRIGGERS: Readonly<Record<string, ReactNode>> = {
  text: "Details",
  avatar: createElement(Avatar, { name: "Jane Doe" }),
  row: createElement(ownRow),
  element: createElement("span", null, "Details"),
  button: createElement(Button, null, "Details"),
  link: createElement(Link, { href: "#details" }, "Details"),
  rawButton: createElement("button", { type: "button" }, "Details"),
  ownButton: createElement(ownButton),
  tooltip: createElement(
    Tooltip,
    { content: "Tip" },
    createElement(IconButton, { ariaLabel: "Settings", icon: "gear" }),
  ),
  tooltipOfText: createElement(Tooltip, { content: "Tip" }, "Details"),
};

type OpenChange = (isOpen: boolean) => void;

const PANELS: Readonly<
  Record<string, (trigger: ReactNode, onOpenChange: OpenChange) => ReactElement>
> = {
  Collapsible: (trigger, onOpenChange) =>
    createElement(Collapsible, { trigger, onOpenChange }, "Content"),
  DropdownMenu: (trigger, onOpenChange) =>
    createElement(DropdownMenu, { trigger, items: [{ id: "edit", label: "Edit" }], onOpenChange }),
  Popover: (trigger, onOpenChange) => createElement(Popover, { trigger, onOpenChange }, "Content"),
};

const CONTROLS = 'button, a[href], [role="button"], [tabindex="0"]';

/** Draws `element` and hands its only Tab stop to `check`. */
function withControl(element: ReactElement, check: (control: HTMLElement) => void): void {
  const tree = DomTestController.renderWeb(createElement(VolouxProvider, null, element));
  try {
    const controls = tree.queryAll(CONTROLS);
    assert.equal(controls.length, 1);
    const [control] = controls;
    assert.ok(control !== undefined);
    check(control);
  } finally {
    tree.unmount();
  }
}

/** Presses a key as the browser does: a button that does not use it is clicked by it. */
function pressKey(control: HTMLElement, key: string): void {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  act(() => {
    control.dispatchEvent(event);
  });
  const isClicked = control.tagName === "BUTTON" || (control.tagName === "A" && key === "Enter");
  if (isClicked && !event.defaultPrevented) {
    act(() => {
      control.click();
    });
  }
}

await describe("@voloux/ui triggers", async () => {
  for (const [panel, create] of Object.entries(PANELS)) {
    // oxlint-disable-next-line no-await-in-loop -- the tests share one document
    await it(`open and close a ${panel}, whatever they are`, () => {
      for (const [name, trigger] of Object.entries(TRIGGERS)) {
        const presses: ReadonlyArray<(control: HTMLElement) => void> = [
          (control) => {
            act(() => {
              control.click();
            });
          },
          (control) => {
            pressKey(control, "Enter");
          },
          (control) => {
            // Space scrolls the page when a link has the focus.
            pressKey(control, name === "link" ? "Enter" : " ");
          },
        ];
        for (const press of presses) {
          const reports: boolean[] = [];
          const onOpenChange = (isOpen: boolean): void => {
            reports.push(isOpen);
          };
          withControl(create(trigger, onOpenChange), (control) => {
            assert.equal(control.getAttribute("aria-expanded"), "false", name);
            press(control);
            assert.equal(control.getAttribute("aria-expanded"), "true", name);
            const panelId = control.getAttribute("aria-controls") ?? "";
            assert.ok(control.ownerDocument.getElementById(panelId) !== null, name);
            press(control);
            assert.equal(control.getAttribute("aria-expanded"), "false", name);
            assert.deepEqual(reports, [true, false], name);
          });
        }
      }
    });
  }

  await it("open a menu by keyboard even when a component keeps the press to itself", () => {
    const element = createElement(DropdownMenu, {
      trigger: createElement(silentButton),
      items: [{ id: "edit", label: "Edit" }],
    });
    withControl(element, (control) => {
      pressKey(control, "Enter");
      assert.equal(control.getAttribute("aria-expanded"), "true");
    });
  });

  await it("stay closed while they are disabled", () => {
    const items = [{ id: "edit", label: "Edit" }];
    const triggers = [
      createElement(Button, { disabled: true }, "Edit"),
      createElement(Button, { disabled: true, focusableWhenDisabled: true }, "Edit"),
      createElement("button", { type: "button", disabled: true }, "Edit"),
    ];
    const menus = [
      ...triggers.map((trigger) => createElement(DropdownMenu, { trigger, items })),
      createElement(DropdownMenu, { trigger: TRIGGERS["button"], items, disabled: true }),
      createElement(DropdownMenu, { trigger: TRIGGERS["avatar"], items, disabled: true }),
    ];
    for (const menu of menus) {
      const tree = DomTestController.renderWeb(createElement(VolouxProvider, null, menu));
      try {
        const control = tree.query('button, [role="button"]');
        assert.ok(control !== null);
        act(() => {
          control.dispatchEvent(
            new PointerEvent("pointerdown", { bubbles: true, button: 0, pointerType: "mouse" }),
          );
        });
        pressKey(control, "Enter");
        assert.notEqual(control.getAttribute("aria-expanded"), "true");
        assert.ok(control.ownerDocument.querySelector('[role="menu"]') === null);
      } finally {
        tree.unmount();
      }
    }
  });

  await it("show a hover card on focus, which describes the element with the focus", () => {
    for (const [name, trigger] of Object.entries(TRIGGERS)) {
      const card = createElement(HoverCard, { trigger, content: "Profile", openDelayMs: 0 });
      withControl(card, (control) => {
        act(() => {
          control.focus();
        });
        const ids = (control.getAttribute("aria-describedby") ?? "").split(" ");
        const texts = ids.map((id) => control.ownerDocument.getElementById(id)?.textContent);
        assert.ok(texts.includes("Profile"), name);
      });
    }
  });

  await it("are described by their tooltip next to what else describes them", () => {
    const button = createElement(
      "button",
      { type: "button", "aria-describedby": "hint" },
      "Details",
    );
    const tooltip = createElement(Tooltip, { content: "Tip", defaultOpen: true }, button);
    withControl(tooltip, (control) => {
      const ids = (control.getAttribute("aria-describedby") ?? "").split(" ");
      assert.equal(ids[0], "hint");
      assert.equal(control.ownerDocument.getElementById(ids[1] ?? "")?.textContent, "Tip");
    });
  });
});
