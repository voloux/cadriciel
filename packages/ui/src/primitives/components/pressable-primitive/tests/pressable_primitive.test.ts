import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useEffect } from "react";

import { DomTestController } from "@voloux/test-utils";

import { InputModalityController } from "../../../../../dist/core/index.js";
import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import {
  PressablePrimitive,
  PressablePrimitiveController,
} from "../../../../../dist/primitives/components/pressable-primitive/index.web.js";

import type { ReactElement } from "react";

import type { PressablePrimitiveProps } from "@voloux/ui/primitives";

function mousePress(type: "pointerdown" | "pointerup"): PointerEvent {
  return new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerId: 1 });
}

function mouseClick(): MouseEvent {
  return new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 });
}

function readDisabled(button: HTMLElement): readonly [boolean, string | null] {
  return [button.hasAttribute("disabled"), button.getAttribute("aria-disabled")];
}

function renderLink(disabled: boolean): ReactElement {
  return createElement(
    PressablePrimitive,
    { disabled, href: "/next", testId: "next" },
    "Next page",
  );
}

function readTabIndex(props: Partial<PressablePrimitiveProps>): string | null {
  const tree = DomTestController.renderWeb(
    createElement(PressablePrimitive, { testId: "pressed", ...props }, "Press"),
  );
  try {
    return tree.getByTestId("pressed").getAttribute("tabindex");
  } finally {
    tree.unmount();
  }
}

await describe("PressablePrimitive", async () => {
  await it("keeps the keyboard on a button that is disabled under it, until the focus leaves", () => {
    const log: string[] = [];
    const renderButton = (disabled: boolean): ReactElement =>
      createElement(
        PressablePrimitive,
        {
          disabled,
          onKeyDown: (event) => {
            log.push(event.key);
          },
          onPress: () => {
            log.push("press");
          },
          testId: "next",
        },
        "Next page",
      );
    InputModalityController.resetForTests("keyboard");
    const tree = DomTestController.renderWeb(renderButton(false));

    try {
      const button = tree.getByTestId("next");
      act(() => {
        button.focus();
      });
      DomTestController.dispatchKey(button, "Enter");
      assert.deepEqual(log.splice(0), ["Enter", "press"]);

      tree.rerender(renderButton(true));
      assert.deepEqual(readDisabled(button), [false, "true"]);
      DomTestController.dispatchKey(button, "Enter");
      DomTestController.dispatchKey(button, "ArrowDown");
      act(() => {
        button.click();
      });
      assert.equal(log.length, 0, "it is as disabled as any other");

      tree.rerender(renderButton(false));
      assert.deepEqual(readDisabled(button), [false, null]);
      tree.rerender(renderButton(true));
      act(() => {
        button.blur();
      });
      assert.deepEqual(readDisabled(button), [true, null]);

      // A click needs no focus, unless the keyboard takes over.
      tree.rerender(renderButton(false));
      InputModalityController.setModality("pointer");
      act(() => {
        button.focus();
      });
      tree.rerender(renderButton(true));
      assert.deepEqual(readDisabled(button), [true, null]);
      tree.rerender(renderButton(false));
      DomTestController.dispatchKey(button, "Enter");
      tree.rerender(renderButton(true));
      assert.deepEqual(readDisabled(button), [false, "true"]);
    } finally {
      tree.unmount();
      InputModalityController.resetForTests();
    }
  });

  await it("gives its element a tab index, without which Safari does not focus it", () => {
    assert.deepEqual(
      [
        readTabIndex({}),
        readTabIndex({ type: "submit" }),
        readTabIndex({ href: "/next" }),
        readTabIndex({ href: "/next", render: createElement("a") }),
        readTabIndex({ tabIndex: -1 }),
        readTabIndex({ disabled: true }),
        readTabIndex({ disabled: true, href: "/next" }),
        // A label leaves the focus to its own control.
        readTabIndex({ render: createElement("label") }),
      ],
      ["0", "0", "0", "0", "-1", null, "-1", null],
    );
  });

  await it("lets a style replace its own spacing in whatever order the sides are given", () => {
    const tree = DomTestController.renderWeb(
      createElement(PressablePrimitive, {
        style: { paddingInline: 8, padding: 20 },
        testId: "padded",
      }),
    );
    try {
      const { style } = tree.getByTestId("padded");
      assert.deepEqual([style.paddingTop, style.paddingLeft], ["20px", "20px"]);
    } finally {
      tree.unmount();
    }
  });

  await it("responds to presses around a small control, and leaves a text in front of it alone", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        {},
        createElement(PressablePrimitive, { testId: "plain" }),
        createElement(PressablePrimitive, { expandHitTarget: true, testId: "around" }),
        createElement(PressablePrimitive, { hitSlop: 8, testId: "slop" }),
        createElement(PressablePrimitive, { expandHitTarget: "end", testId: "end" }),
      ),
    );
    try {
      assert.deepEqual(
        ["plain", "around", "slop", "end"].map((id) =>
          tree.getByTestId(id).getAttribute("data-vx-hit-expand"),
        ),
        [null, "true", "true", "end"],
      );
    } finally {
      tree.unmount();
    }

    const small = { size: { width: 20, height: 20 }, targetSize: 44 } as const;
    const resolve = PressablePrimitiveController.resolveNativeHitSlop;
    assert.deepEqual(resolve({ ...small, expandHitTarget: true, direction: "ltr" }), {
      top: 12,
      right: 12,
      bottom: 12,
      left: 12,
    });
    assert.deepEqual(resolve({ ...small, expandHitTarget: "end", direction: "ltr" }), {
      top: 12,
      right: 24,
      bottom: 12,
      left: 0,
    });
    assert.deepEqual(resolve({ ...small, expandHitTarget: "end", direction: "rtl" }), {
      top: 12,
      right: 0,
      bottom: 12,
      left: 24,
    });
    const wide = { width: 120, height: 32 };
    assert.deepEqual(
      resolve({ size: wide, targetSize: 44, expandHitTarget: true, direction: "ltr" }),
      { top: 6, right: 0, bottom: 6, left: 0 },
    );
    assert.equal(
      resolve({ size: wide, targetSize: 24, expandHitTarget: true, direction: "ltr" }),
      undefined,
    );
  });

  await it("keeps the focus on a link that is disabled under it, although it has no address then", () => {
    InputModalityController.resetForTests("keyboard");
    const tree = DomTestController.renderWeb(renderLink(false));
    try {
      const link = tree.getByTestId("next");
      act(() => {
        link.focus();
      });
      tree.rerender(renderLink(true));
      assert.equal(link.getAttribute("href"), null);
      assert.equal(link.getAttribute("tabindex"), "0", "browsers only focus links with an address");
      act(() => {
        link.blur();
      });
      assert.equal(link.getAttribute("tabindex"), "-1");
    } finally {
      tree.unmount();
      InputModalityController.resetForTests();
    }
  });

  await it("handles click, keyboard Enter/Space, ariaDisabled, and href", () => {
    let pressCount = 0;
    let disabledPressCount = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(
          PressablePrimitive,
          {
            testId: "btn-active",
            ariaLabel: "Submit action",
            onPress: () => {
              pressCount += 1;
            },
          },
          "Submit",
        ),
        createElement(
          PressablePrimitive,
          {
            testId: "btn-aria-disabled",
            ariaDisabled: true,
            onPress: () => {
              disabledPressCount += 1;
            },
          },
          "Soft disabled",
        ),
        createElement(
          PressablePrimitive,
          { testId: "link-external", href: "https://example.com", target: "_blank" },
          "Visit",
        ),
      ),
    );

    try {
      const activeBtn = tree.getByTestId("btn-active");
      assert.equal(activeBtn.tagName, "BUTTON");
      assert.equal(activeBtn.getAttribute("type"), "button");

      act(() => {
        activeBtn.click();
      });
      assert.equal(pressCount, 1);

      DomTestController.dispatchKey(activeBtn, "Enter");
      assert.equal(pressCount, 2);

      DomTestController.dispatchKey(activeBtn, " ");
      assert.equal(pressCount, 3);

      const softDisabled = tree.getByTestId("btn-aria-disabled");
      assert.equal(softDisabled.getAttribute("aria-disabled"), "true");
      assert.equal(softDisabled.hasAttribute("disabled"), false);

      act(() => {
        softDisabled.click();
      });
      DomTestController.dispatchKey(softDisabled, "Enter");
      DomTestController.dispatchKey(softDisabled, " ");
      assert.equal(disabledPressCount, 0);

      const link = tree.getByTestId("link-external");
      assert.equal(link.tagName, "A");
      assert.equal(link.getAttribute("href"), "https://example.com");
      assert.equal(link.getAttribute("rel"), "noopener noreferrer");
    } finally {
      tree.unmount();
    }
  });

  await it("handles pointer cancel/leave, emits data-vx-pressable conditionally, and resets button UA styles", () => {
    let pressOutCount = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(
          PressablePrimitive,
          {
            testId: "press-cancel-btn",
            style: { lineHeight: 21, padding: 8 },
            onPressOut: () => {
              pressOutCount += 1;
            },
          },
          "Press",
        ),
        createElement(
          PressablePrimitive,
          { testId: "p-suppressed", suppressDefaultFocusRing: true },
          "Suppressed",
        ),
        createElement(
          PressablePrimitive,
          { testId: "p-custom-outline", style: { outline: "2px solid red" } },
          "Custom",
        ),
        createElement(PressablePrimitive, { focusRing: "inside", testId: "p-inside" }, "Inside"),
      ),
    );

    try {
      const btn = tree.getByTestId("press-cancel-btn");
      assert.equal(btn.getAttribute("data-vx-pressable"), "true");
      assert.equal(btn.style.outlineStyle, "");
      assert.equal(btn.style.lineHeight, "21px");
      assert.equal(btn.style.appearance, "none");
      assert.equal(btn.style.margin, "0px");
      assert.equal(btn.style.padding, "8px");

      DomTestController.dispatchPointer(btn, "pointerdown");
      act(() => {
        btn.dispatchEvent(new Event("pointerout", { bubbles: true }));
      });
      assert.equal(pressOutCount, 1);

      DomTestController.dispatchPointer(btn, "pointerdown");
      act(() => {
        btn.dispatchEvent(new Event("pointercancel", { bubbles: true }));
      });
      assert.equal(pressOutCount, 2);

      const pSuppressed = tree.getByTestId("p-suppressed");
      assert.equal(pSuppressed.getAttribute("data-vx-pressable"), null);
      assert.equal(pSuppressed.style.outlineStyle, "none");

      const pCustom = tree.getByTestId("p-custom-outline");
      assert.equal(pCustom.getAttribute("data-vx-pressable"), null);

      assert.equal(btn.getAttribute("data-vx-focus-ring"), "outside");
      assert.equal(pSuppressed.getAttribute("data-vx-focus-ring"), null);
      assert.equal(tree.getByTestId("p-inside").getAttribute("data-vx-focus-ring"), "inside");
    } finally {
      tree.unmount();
    }
  });

  await it("steps aside while it is passive, without mounting its content again", () => {
    let mounts = 0;
    let presses = 0;
    function useContent(): string {
      useEffect(() => {
        mounts += 1;
      }, []);
      return "Content";
    }
    const onPress = (): void => {
      presses += 1;
    };
    const draw = (passive: boolean): ReactElement =>
      createElement(
        PressablePrimitive,
        { onPress, passive, render: createElement("span"), role: "button", tabIndex: 0 },
        createElement(useContent),
      );

    const tree = DomTestController.renderWeb(draw(false));
    try {
      const element = tree.query("span");
      assert.ok(element !== null);
      assert.equal(element.getAttribute("role"), "button");
      assert.equal(element.tabIndex, 0);
      act(() => {
        element.click();
      });

      tree.rerender(draw(true));
      assert.ok(tree.query("span") === element);
      assert.deepEqual(element.getAttributeNames(), ["style"]);
      assert.equal(element.style.cssText, "display: contents;");
      act(() => {
        element.click();
      });

      tree.rerender(draw(false));
      assert.equal(element.getAttribute("role"), "button");
      assert.equal(presses, 1);
      assert.equal(mounts, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("leaves the presses, keys, and focus of a control inside of it to that control", () => {
    const calls: string[] = [];
    const record = (name: string) => (): void => {
      calls.push(name);
    };
    const tree = DomTestController.renderWeb(
      createElement(
        PressablePrimitive,
        {
          testId: "agree",
          role: "checkbox",
          onBlur: record("blur"),
          onFocus: record("focus"),
          onKeyDown: record("key"),
          onPress: record("press"),
        },
        createElement("span", { "data-testid": "text" }, "I agree to the "),
        createElement("a", { href: "#terms", "data-testid": "terms" }, "terms"),
      ),
    );
    /** Sends an event and returns whether the browser still does what it does by default. */
    const send = (testId: string, event: Event): boolean => {
      act(() => {
        tree.getByTestId(testId).dispatchEvent(event);
      });
      return !event.defaultPrevented;
    };

    try {
      const box = tree.getByTestId("agree");
      act(() => {
        tree.getByTestId("terms").focus();
      });
      assert.equal(box.dataset.focusVisible, undefined, "the link has the only focus ring");
      send("terms", mousePress("pointerdown"));
      assert.equal(box.dataset.pressed, undefined);
      assert.equal(send("terms", mouseClick()), true, "the link is followed");
      const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
      assert.equal(send("terms", enter), true, "the link is followed");
      assert.equal(calls.length, 0);

      // The browser clicks the element around both when the press ends beside the link.
      send("terms", mousePress("pointerdown"));
      send("agree", mouseClick());
      assert.equal(calls.length, 0);

      send("text", mousePress("pointerdown"));
      send("text", mousePress("pointerup"));
      send("text", mouseClick());
      assert.deepEqual(calls, ["press"]);
    } finally {
      tree.unmount();
    }
  });

  await it("presses the control that a finger taps, and no other one", () => {
    const calls: string[] = [];
    const pressable = (name: string): ReactElement =>
      createElement(PressablePrimitive, {
        key: name,
        testId: name,
        onPress: () => {
          calls.push(name);
        },
      });
    const tree = DomTestController.renderWeb(
      createElement(Box, null, pressable("first"), pressable("second")),
    );
    const send = (testId: string, event: Event): void => {
      act(() => {
        tree.getByTestId(testId).dispatchEvent(event);
      });
    };
    const touch = (testId: string, ...types: readonly string[]): void => {
      for (const type of types) {
        send(testId, new PointerEvent(type, { bubbles: true, pointerId: 1, pointerType: "touch" }));
      }
    };

    try {
      touch("first", "pointerdown", "pointerup");
      send("first", mouseClick());
      touch("second", "pointerdown", "pointerup");
      send("second", mouseClick());
      assert.deepEqual(calls, ["first", "second"]);

      // Something that closes on the touch, such as a backdrop, leaves the click to what lies below.
      touch("first", "pointerdown", "pointerup");
      send("second", mouseClick());
      assert.deepEqual(calls, ["first", "second"]);

      // A finger that scrolls the page ends its touch without a click.
      touch("second", "pointerdown", "pointercancel");
      touch("first", "pointerdown", "pointerup");
      send("second", mouseClick());
      assert.deepEqual(calls, ["first", "second"]);
    } finally {
      tree.unmount();
      InputModalityController.resetForTests();
    }
  });

  await it("ignores the click at the end of a long press, but not the next one of a screen reader", (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const calls: string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(PressablePrimitive, {
        testId: "held",
        onLongPress: () => {
          calls.push("held");
        },
        onPress: () => {
          calls.push("pressed");
        },
      }),
    );
    const held = tree.getByTestId("held");
    const hold = (): void => {
      act(() => {
        held.dispatchEvent(mousePress("pointerdown"));
        context.mock.timers.tick(600);
      });
    };
    try {
      hold();
      act(() => {
        held.dispatchEvent(mousePress("pointerup"));
        held.dispatchEvent(mouseClick());
      });
      assert.deepEqual(calls.splice(0), ["held"]);

      // Released beside the element, so that no click follows.
      hold();
      act(() => {
        document.body.dispatchEvent(mousePress("pointerup"));
      });
      act(() => {
        held.click();
      });
      assert.deepEqual(calls, ["held", "pressed"]);
    } finally {
      tree.unmount();
    }
  });

  await it("ignores non-primary buttons and held Space, and leaves submit buttons to native activation", () => {
    let pressIns = 0;
    let pressOuts = 0;
    let presses = 0;
    let submitPresses = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(
          PressablePrimitive,
          {
            testId: "press-guard",
            onPressIn: () => {
              pressIns += 1;
            },
            onPressOut: () => {
              pressOuts += 1;
            },
            onPress: () => {
              presses += 1;
            },
          },
          "Guarded",
        ),
        createElement(
          PressablePrimitive,
          {
            testId: "press-submit",
            type: "submit",
            onPress: () => {
              submitPresses += 1;
            },
          },
          "Send",
        ),
      ),
    );

    try {
      const guard = tree.getByTestId("press-guard");

      act(() => {
        guard.dispatchEvent(
          new MouseEvent("pointerdown", { bubbles: true, cancelable: true, button: 2 }),
        );
      });
      assert.equal(pressIns, 0);
      DomTestController.dispatchPointer(guard, "pointerdown");
      assert.equal(pressIns, 1);
      DomTestController.dispatchPointer(guard, "pointerup");
      assert.equal(pressOuts, 1);

      // A click with Ctrl on a Mac presses the primary button, but the menu gets the release.
      for (const pointerType of ["mouse", "touch"]) {
        act(() => {
          guard.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType }));
          guard.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
        });
      }
      assert.equal(pressIns, 3);
      assert.equal(pressOuts, 2, "a finger that is held down goes on pressing");
      DomTestController.dispatchPointer(guard, "pointerup");

      DomTestController.dispatchKey(guard, " ");
      assert.equal(presses, 1);
      act(() => {
        guard.dispatchEvent(
          new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true, repeat: true }),
        );
      });
      assert.equal(presses, 1);

      const submit = tree.getByTestId("press-submit");
      let spacePrevented = true;
      act(() => {
        const event = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
        submit.dispatchEvent(event);
        spacePrevented = event.defaultPrevented;
      });
      assert.equal(spacePrevented, false);
      assert.equal(submitPresses, 0);
      act(() => {
        submit.click();
      });
      assert.equal(submitPresses, 1);
    } finally {
      tree.unmount();
    }
  });
});
