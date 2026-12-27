import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { NestedEventGuard } from "@voloux/ui/core";
import { VolouxProvider } from "@voloux/ui/surface";

import { LabeledControl } from "../../../../../dist/shared/components/labeled-control/index.js";

import type { ReactNode } from "react";

import type { LabeledControlProps } from "../../../../../dist/shared/components/labeled-control/index.js";

interface Content {
  readonly ariaLabel?: string;
  readonly description?: ReactNode;
  readonly disabled?: boolean;
  readonly label?: ReactNode;
  readonly style?: LabeledControlProps["style"];
}

interface Page {
  readonly calls: string[];
  readonly control: HTMLElement;
  readonly find: (testId: string) => HTMLElement;
}

const LINKED = createElement(
  "span",
  { "data-testid": "text" },
  "I agree to the ",
  createElement("a", { href: "#terms", "data-testid": "terms" }, "terms"),
);

function withControl(content: Content, check: (page: Page) => void): void {
  const calls: string[] = [];
  const record = (name: string) => (): void => {
    calls.push(name);
  };
  const props: LabeledControlProps = {
    ariaChecked: false,
    children: createElement("i", { "data-testid": "box" }),
    description: undefined,
    descriptionId: "description",
    label: undefined,
    labelSize: { fontSize: 16, lineHeight: 24 },
    onHoverIn: record("hover in"),
    onHoverOut: record("hover out"),
    onPress: record("press"),
    onPressIn: record("press in"),
    onPressOut: record("press out"),
    role: "checkbox",
    testId: "control",
    ...content,
  };
  const tree = DomTestController.renderWeb(
    createElement(VolouxProvider, null, createElement(LabeledControl, props)),
  );
  try {
    check({
      calls,
      control: tree.getByTestId("control"),
      find: (testId) => tree.getByTestId(testId),
    });
  } finally {
    tree.unmount();
  }
}

/** What the elements that name `control` say. */
function nameOf(control: HTMLElement): string | undefined {
  const id = control.getAttribute("aria-labelledby");
  return id === null
    ? undefined
    : (control.ownerDocument.querySelector(`[id="${id}"]`)?.textContent ?? "nothing");
}

/** Sends an event and returns whether the browser still does what it does by default. */
function send(target: HTMLElement, event: Event): boolean {
  act(() => {
    target.dispatchEvent(event);
  });
  return !event.defaultPrevented;
}

function pointer(type: string, button = 0): PointerEvent {
  return new PointerEvent(type, { bubbles: true, button, pointerId: 1, pointerType: "mouse" });
}

function mouse(type: string): MouseEvent {
  return new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1 });
}

/** Where the element around a control stands whose app gives it this position. */
function positionWith(position?: "absolute" | "static"): string | undefined {
  let found: string | undefined;
  withControl(
    { label: LINKED, ...(position === undefined ? {} : { style: { position } }) },
    ({ control }) => {
      found = control.parentElement?.style.position;
    },
  );
  return found;
}

await describe("LabeledControl", async () => {
  await it("is one button with its label and description when both are plain text", () => {
    withControl({ label: "Newsletter", description: "Once a week" }, ({ control, find }) => {
      assert.equal(control.tagName, "BUTTON");
      assert.equal(control.contains(find("box")), true);
      assert.equal(control.textContent, "NewsletterOnce a week");
      assert.equal(nameOf(control), "Newsletter", "the description is not part of the name");
      assert.equal(control.getAttribute("aria-label"), null);
    });
    withControl({ ariaLabel: "News", label: "Newsletter" }, ({ control }) => {
      assert.equal(control.getAttribute("aria-label"), "News");
      assert.equal(nameOf(control), undefined, "it would win over the label of the app");
    });
  });

  await it("lies behind a label with a link, and is named by it", () => {
    withControl({ label: LINKED, description: "Required" }, ({ control, find }) => {
      assert.equal(control.contains(find("terms")), false);
      assert.equal(nameOf(control), "I agree to the terms");
      assert.equal(control.getAttribute("aria-label"), "I agree to the terms");
    });
    withControl({ label: "Terms", description: LINKED }, ({ control, find }) => {
      assert.equal(control.contains(find("terms")), false);
      assert.equal(nameOf(control), "Terms");
    });
  });

  await it("keeps a press on its text from a row or a card around it", () => {
    withControl({ label: LINKED }, ({ control, find }) => {
      const event = { target: find("text"), currentTarget: control.ownerDocument.body };
      assert.equal(NestedEventGuard.isFromControl(event), true);
    });
  });

  await it("stands where the app puts it, and holds the pressed area either way", () => {
    assert.deepEqual(
      [positionWith(), positionWith("static"), positionWith("absolute")],
      ["relative", "relative", "absolute"],
    );
  });

  await it("is used by a press beside the link, and keeps the focus", () => {
    withControl({ label: LINKED }, ({ calls, control, find }) => {
      send(find("text"), pointer("pointerdown"));
      assert.equal(send(find("text"), mouse("mousedown")), false, "the focus does not get lost");
      assert.ok(control.ownerDocument.activeElement === control);
      send(find("text"), pointer("pointerup"));
      send(find("text"), mouse("click"));
      send(find("box"), mouse("click"));
      assert.deepEqual(calls, ["press in", "press out", "press", "press"]);

      calls.splice(0);
      send(control, pointer("pointerdown"));
      send(control, pointer("pointerup"));
      send(control, mouse("click"));
      assert.equal(calls.filter((name) => name === "press").length, 1);
      assert.equal(calls.filter((name) => name === "press in").length, 1);

      calls.splice(0);
      send(find("text"), pointer("pointerdown", 2));
      assert.equal(calls.length, 0, "the right button opens a menu");
    });
  });

  await it("leaves the link in its label alone", () => {
    withControl({ label: LINKED }, ({ calls, control, find }) => {
      const link = find("terms");
      send(link, pointer("pointerdown"));
      assert.equal(send(link, mouse("mousedown")), true);
      assert.equal(send(link, mouse("click")), true, "the browser follows the link");
      // The browser clicks the element around both when the press ends beside the link.
      send(link, pointer("pointerdown"));
      send(find("text"), mouse("click"));
      assert.equal(calls.filter((name) => name.startsWith("press ")).length, 0);
      assert.equal(calls.includes("press"), false);
      assert.ok(control.ownerDocument.activeElement !== control);
    });
  });

  await it("ignores presses while it is disabled", () => {
    withControl({ disabled: true, label: LINKED }, ({ calls, find }) => {
      send(find("text"), pointer("pointerdown"));
      send(find("text"), mouse("click"));
      assert.equal(calls.length, 0);
    });
  });
});
