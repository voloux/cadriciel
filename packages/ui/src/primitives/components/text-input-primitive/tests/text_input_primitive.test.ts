import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useState } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import {
  TextInputPrimitive,
  TextInputPrimitiveController,
} from "../../../../../dist/primitives/components/text-input-primitive/index.web.js";

import type { ReactElement } from "react";

import type { PrimitiveStyle, TextInputPrimitiveProps } from "@voloux/ui/primitives";

const LINE_HEIGHT = 20;

/** The color that the stylesheet uses for a field that the browser has filled in. */
function readInk(style: PrimitiveStyle): unknown {
  return Reflect.get(TextInputPrimitiveController.resolveWebFieldStyle(style), "--vx-field-ink");
}

function growingBox(value: string): ReturnType<typeof createElement> {
  return createElement(TextInputPrimitive, {
    testId: "notes",
    multiline: true,
    autoGrow: true,
    value,
    onChangeText: () => {},
  });
}

function priceField(value: string): ReturnType<typeof createElement> {
  return createElement(TextInputPrimitive, { testId: "price", value, onChangeText: () => {} });
}

function typedTextSize(fontSize: string | number): string | number | undefined {
  return TextInputPrimitiveController.resolveWebFieldStyle({ fontSize }).fontSize;
}

/** Sends an event of the Enter key, and tells whether the browser is kept from handling it. */
function isKept(target: HTMLElement, type: string, repeat = false): boolean {
  const event = new KeyboardEvent(type, { key: "Enter", bubbles: true, cancelable: true, repeat });
  target.dispatchEvent(event);
  return event.defaultPrevented;
}

/** A field of an app that shows its text in another form than it was typed in. */
function useRewritingProbe(props: { readonly rewrite: (text: string) => string }): ReactElement {
  const [text, setText] = useState("");
  return createElement(
    "div",
    null,
    createElement(TextInputPrimitive, {
      testId: "code",
      value: text,
      onChangeText: (typed: string) => {
        setText(props.rewrite(typed));
      },
    }),
    createElement("button", {
      type: "button",
      onClick: () => {
        setText("");
      },
    }),
  );
}

function callHandler(node: HTMLElement, name: string, event: Record<string, unknown> = {}): void {
  const key = Object.keys(node).find((entry) => entry.startsWith("__reactProps$"));
  const reactProps: unknown = key === undefined ? undefined : Reflect.get(node, key);
  assert.ok(typeof reactProps === "object" && reactProps !== null);
  const handler: unknown = Reflect.get(reactProps, name);
  assert.ok(typeof handler === "function");
  act(() => {
    Reflect.apply(handler, undefined, [{ target: node, currentTarget: node, ...event }]);
  });
}

/** Changes the text like a key does: the browser first, and then React hears of it. */
function typeText(node: HTMLInputElement, text: string, caret = text.length): void {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(node, text);
  node.setSelectionRange(caret, caret);
  callHandler(node, "onChange");
}

/**
 * The test DOM has no layout. Here, each line of a text box is as tall as `LINE_HEIGHT`, and as in
 * Safari, the end of a long placeholder does not count.
 */
function layOutTextBoxes(node: HTMLElement): () => void {
  const prototype: unknown = Object.getPrototypeOf(node);
  assert.ok(typeof prototype === "object" && prototype !== null);
  Object.defineProperties(prototype, {
    offsetWidth: { configurable: true, get: () => 200 },
    offsetHeight: { configurable: true, get: () => 2 },
    clientHeight: { configurable: true, get: () => 0 },
    scrollHeight: {
      configurable: true,
      get(this: HTMLTextAreaElement) {
        const text = this.value.split("\n").length * LINE_HEIGHT;
        const placeholder = this.placeholder.split("\n").length * LINE_HEIGHT - 7;
        return this.value === "" ? Math.max(text, placeholder) : text;
      },
    },
  });
  return () => {
    for (const key of ["offsetWidth", "offsetHeight", "clientHeight", "scrollHeight"]) {
      Reflect.deleteProperty(prototype, key);
    }
  };
}

/** What a field tells the keyboard of a phone. */
function readHints(props: TextInputPrimitiveProps): ReadonlyArray<string | null> {
  const tree = DomTestController.renderWeb(
    createElement(TextInputPrimitive, { testId: "field", ...props }),
  );
  try {
    const field = tree.getByTestId("field");
    return ["autocapitalize", "autocorrect", "spellcheck", "enterkeyhint"].map((name) =>
      field.getAttribute(name),
    );
  } finally {
    tree.unmount();
  }
}

const onSubmit = (): void => undefined;

/** Covers a part of the window, as a keyboard on the screen does, until the returned call. */
function showKeyboard(page: Document, height: number): () => void {
  const { defaultView } = page;
  assert.ok(defaultView !== null);
  Object.defineProperty(defaultView, "visualViewport", {
    configurable: true,
    value: { height: defaultView.innerHeight - height, offsetTop: 0, scale: 1 },
  });
  return () => {
    Reflect.deleteProperty(defaultView, "visualViewport");
  };
}

/** Whether a field loses the focus when Enter is pressed on a keyboard on the screen. */
function leavesWithEnter(props: TextInputPrimitiveProps, keyboardHeight: number): boolean {
  const tree = DomTestController.renderWeb(
    createElement(TextInputPrimitive, { testId: "field", ...props }),
  );
  const hideKeyboard = showKeyboard(tree.container.ownerDocument, keyboardHeight);
  try {
    const field = tree.getByTestId("field");
    act(() => {
      field.focus();
      for (const type of ["keydown", "keyup"]) {
        field.dispatchEvent(new KeyboardEvent(type, { key: "Enter", bubbles: true }));
      }
    });
    return field.ownerDocument.activeElement !== field;
  } finally {
    hideKeyboard();
    tree.unmount();
  }
}

await describe("TextInputPrimitive", async () => {
  await it("handles single-line, secureTextEntry, multiline, ARIA attributes, and onSubmit", () => {
    let submittedValue = "";
    let changedValue = "";

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(TextInputPrimitive, {
          testId: "input-single",
          value: "hello",
          ariaLabel: "Greeting",
          ariaInvalid: true,
          ariaRequired: true,
          onChangeText: (val: string) => {
            changedValue = val;
          },
          onSubmit: (val: string) => {
            submittedValue = val;
          },
        }),
        createElement(TextInputPrimitive, { testId: "input-password", secureTextEntry: true }),
        createElement(TextInputPrimitive, { testId: "input-multi", multiline: true, rows: 4 }),
      ),
    );

    try {
      const input = tree.getByTestId("input-single");
      assert.equal(input.tagName, "INPUT");
      assert.equal(input.getAttribute("aria-invalid"), "true");
      assert.equal(input.getAttribute("aria-required"), "true");

      DomTestController.dispatchKey(input, "Enter");
      assert.equal(submittedValue, "hello");
      assert.equal(changedValue, "");

      const password = tree.getByTestId("input-password");
      assert.equal(password.getAttribute("type"), "password");

      const multi = tree.getByTestId("input-multi");
      assert.equal(multi.tagName, "TEXTAREA");
      assert.equal(multi.getAttribute("rows"), "4");
    } finally {
      tree.unmount();
    }
  });

  await it("guards onSubmit when readOnly, forwards ariaLabelledBy, and ignores IME-confirm Enter", () => {
    let readOnlySubmits = 0;
    let imeSubmits = 0;

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(TextInputPrimitive, {
          testId: "ti-readonly",
          value: "abc",
          readOnly: true,
          ariaLabelledBy: "lbl-1",
          onSubmit: () => {
            readOnlySubmits += 1;
          },
        }),
        createElement(TextInputPrimitive, {
          testId: "ime-input",
          defaultValue: "kana",
          onSubmit: () => {
            imeSubmits += 1;
          },
        }),
      ),
    );

    try {
      const readOnlyInput = tree.getByTestId("ti-readonly");
      assert.equal(readOnlyInput.getAttribute("aria-labelledby"), "lbl-1");
      DomTestController.dispatchKey(readOnlyInput, "Enter");
      assert.equal(readOnlySubmits, 0);

      const imeInput = tree.getByTestId("ime-input");
      act(() => {
        const event = new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        });
        Object.defineProperty(event, "keyCode", { value: 229 });
        imeInput.dispatchEvent(event);
      });
      assert.equal(imeSubmits, 0);

      DomTestController.dispatchKey(imeInput, "Enter");
      assert.equal(imeSubmits, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("shows typed text in the size that the stylesheet asks for at least", () => {
    assert.equal(typedTextSize(14), "max(14px, var(--vx-field-text-min, 0px))");
    assert.equal(typedTextSize("0.875rem"), "max(0.875rem, var(--vx-field-text-min, 0px))");
    assert.equal(typedTextSize("var(--size)"), "max(var(--size), var(--vx-field-text-min, 0px))");
    // CSS cannot compare a keyword with a length.
    assert.equal(typedTextSize("inherit"), "inherit");
    assert.equal(TextInputPrimitiveController.resolveWebFieldStyle({}).fontSize, undefined);
    // Browsers do not zoom into a list of options, which shares the other styles.
    assert.equal(TextInputPrimitiveController.resolveWebStyle({ fontSize: 14 }).fontSize, 14);
  });

  await it("shows typed text in the weight and with the digits of the text around it", () => {
    const plain = TextInputPrimitiveController.resolveWebFieldStyle(undefined);
    assert.equal(plain.fontWeight, "inherit");
    assert.equal(plain.fontVariantNumeric, "inherit");
    assert.equal(plain.fontOpticalSizing, "inherit");
    const styled = TextInputPrimitiveController.resolveWebFieldStyle({
      fontWeight: 600,
      fontVariantNumeric: "tabular-nums",
    });
    assert.equal(styled.fontWeight, 600);
    assert.equal(styled.fontVariantNumeric, "tabular-nums");
  });

  await it("lets the stylesheet put a font before the one of the system for the dots of a password", () => {
    const { resolveWebSecretStyle } = TextInputPrimitiveController;
    assert.equal(
      resolveWebSecretStyle({ fontFamily: "Inter, system-ui, -apple-system, sans-serif" })
        .fontFamily,
      "Inter, var(--vx-dots-font,) system-ui, -apple-system, sans-serif",
    );
    // The font of the system draws its own dots.
    assert.equal(resolveWebSecretStyle({ fontFamily: "system-ui" }).fontFamily, "system-ui");
    assert.deepEqual(resolveWebSecretStyle({ color: "red" }), { color: "red" });
  });

  await it("tells the stylesheet the color of its text, for fields that a browser fills in", () => {
    assert.equal(readInk({ color: "#0f172a" }), "#0f172a");
    assert.equal(readInk({}), undefined);
  });

  await it("keeps the text selected that Tab has selected when another one is shown", () => {
    const tree = DomTestController.renderWeb(priceField("1.234 €"));
    try {
      const input = tree.getByTestId("price");
      assert.ok(input instanceof HTMLInputElement);
      const selection = (): readonly unknown[] => [input.selectionStart, input.selectionEnd];

      input.select();
      act(() => {
        input.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      });
      tree.rerender(priceField("1234"));
      assert.deepEqual(selection(), [0, 4]);

      input.setSelectionRange(2, 2);
      tree.rerender(priceField("12345"));
      assert.notDeepEqual(selection(), [0, 5], "only what was selected on focus");

      // Firefox puts the cursor under the mouse before it tells about the focus.
      tree.rerender(priceField("1.234 €"));
      input.setSelectionRange(4, 4);
      act(() => {
        input.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      });
      tree.rerender(priceField("1234"));
      assert.deepEqual(selection(), [3, 3], "still in front of the 4");
    } finally {
      tree.unmount();
    }
  });

  await it("does not take the focus back when the text changes after the user has left", () => {
    const tree = DomTestController.renderWeb(priceField("1.234 €"));
    try {
      const input = tree.getByTestId("price");
      assert.ok(input instanceof HTMLInputElement);
      let selections = 0;
      input.select();
      act(() => {
        input.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
        input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
      });
      input.select = (): void => {
        selections += 1;
      };
      tree.rerender(priceField("1234"));
      assert.equal(selections, 0, "a selection focuses the field in some browsers");
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the rest of the Enter key from what gets the focus on submit", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        "div",
        null,
        createElement(TextInputPrimitive, {
          testId: "address",
          value: "a.dev",
          onSubmit: () => {
            document.querySelector<HTMLElement>("button")?.focus();
          },
        }),
        createElement("button", { type: "button" }, "Edit"),
      ),
    );
    try {
      const input = tree.getByTestId("address");
      const button = tree.query("button");
      assert.ok(button !== null);
      assert.equal(isKept(input, "keydown"), false);
      assert.equal(document.activeElement, button);
      assert.equal(isKept(button, "keypress"), true, "it would press the button");
      assert.equal(isKept(button, "keydown", true), true, "the key is still held");
      assert.equal(isKept(button, "keypress", true), true);
      isKept(button, "keyup");
      assert.equal(isKept(button, "keydown"), false, "a key press of its own");
      assert.equal(isKept(button, "keypress"), false);

      isKept(input, "keydown");
      assert.equal(isKept(input, "keypress"), false, "a form around the field is still sent");
    } finally {
      tree.unmount();
    }
  });

  await it("gets as tall as its text with `autoGrow`, and smaller again", () => {
    const tree = DomTestController.renderWeb(growingBox(""));
    const node = tree.getByTestId("notes");
    const restore = layOutTextBoxes(node);
    try {
      const heights = ["one", "one\ntwo\nthree", "one"].map((text) => {
        tree.rerender(growingBox(text));
        return node.style.height;
      });
      // The borders belong to the height, and the copy that is measured is gone.
      assert.deepEqual(heights, ["22px", "62px", "22px"]);
      assert.equal(tree.queryAll("textarea").length, 1);
    } finally {
      restore();
      tree.unmount();
    }
  });

  await it("gets as tall as its placeholder with `autoGrow`, but only while it is empty", () => {
    const tree = DomTestController.renderWeb(growingBox(""));
    const node = tree.getByTestId("notes");
    const restore = layOutTextBoxes(node);
    try {
      const heights = ["", "one", ""].map((value) => {
        tree.rerender(
          createElement(TextInputPrimitive, {
            autoGrow: true,
            multiline: true,
            onChangeText: () => {},
            placeholder: "one\ntwo\nthree",
            testId: "notes",
            value,
          }),
        );
        return node.style.height;
      });
      assert.deepEqual(heights, ["62px", "22px", "62px"]);
    } finally {
      restore();
      tree.unmount();
    }
  });

  await it("leaves the height of a box alone that does not grow", () => {
    const tree = DomTestController.renderWeb(
      createElement(TextInputPrimitive, {
        testId: "notes",
        multiline: true,
        style: { height: 80 },
      }),
    );
    const node = tree.getByTestId("notes");
    const restore = layOutTextBoxes(node);
    try {
      tree.rerender(
        createElement(TextInputPrimitive, {
          testId: "notes",
          multiline: true,
          style: { height: 80 },
          value: "one\ntwo\nthree\nfour\nfive",
          onChangeText: () => {},
        }),
      );
      assert.equal(node.style.height, "80px");
      assert.equal(node.getAttribute("data-vx-autogrow"), null);
    } finally {
      restore();
      tree.unmount();
    }
  });

  await it("tells the keyboard of a phone about its text and its Enter key", () => {
    for (const multiline of [false, true]) {
      assert.deepEqual(readHints({ multiline }), [null, null, null, null]);
      assert.deepEqual(
        readHints({
          autoCapitalize: "none",
          autoCorrect: false,
          enterKeyHint: "go",
          multiline,
          spellCheck: false,
        }),
        ["none", "off", "false", "go"],
      );
    }
    assert.deepEqual(readHints({ autoCorrect: true, spellCheck: true }).slice(1, 3), [
      "on",
      "true",
    ]);
    // Otherwise the key leads to the next field of a form on Android, and nothing is submitted.
    assert.equal(readHints({ onSubmit }).at(-1), "enter");
    assert.equal(readHints({ inputType: "search", onSubmit }).at(-1), "search");
    assert.equal(readHints({ enterKeyHint: "next", onSubmit }).at(-1), "next");
    assert.equal(readHints({ multiline: true, onSubmit }).at(-1), null);
  });

  await it("closes the keyboard on a screen with an Enter key that ends the typing", () => {
    assert.deepEqual(
      (["done", "go", "search", "enter", "next", "previous", "send"] as const).map((enterKeyHint) =>
        leavesWithEnter({ enterKeyHint }, 270),
      ),
      [true, true, true, false, false, false, false],
    );
    assert.equal(leavesWithEnter({}, 270), false);
    assert.equal(leavesWithEnter({ onSubmit }, 270), false);
    // Only the bar for a field, which an iPad shows with a keyboard on the desk.
    assert.equal(leavesWithEnter({ enterKeyHint: "done" }, 55), false);
    assert.equal(leavesWithEnter({ enterKeyHint: "done" }, 0), false);
  });

  await it("stays in a field that gets the focus while Enter is held", () => {
    const tree = DomTestController.renderWeb(
      createElement(TextInputPrimitive, { enterKeyHint: "done", testId: "field" }),
    );
    const hideKeyboard = showKeyboard(tree.container.ownerDocument, 270);
    try {
      const field = tree.getByTestId("field");
      act(() => {
        field.focus();
        field.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true }));
      });
      assert.equal(field.ownerDocument.activeElement, field);
    } finally {
      hideKeyboard();
      tree.unmount();
    }
  });

  await it("knows what Enter does on React Native", () => {
    const { resolveNativeReturnKeyType, resolveNativeSubmitBehavior } =
      TextInputPrimitiveController;
    assert.equal(resolveNativeReturnKeyType(undefined, false), "done");
    assert.equal(resolveNativeReturnKeyType("search", false), "search");
    assert.equal(resolveNativeReturnKeyType("search", false, "go"), "go");
    assert.equal(resolveNativeReturnKeyType(undefined, false, "enter"), "default");
    assert.equal(resolveNativeReturnKeyType(undefined, true), "default");
    assert.equal(resolveNativeReturnKeyType(undefined, true, "send"), "send");

    assert.equal(resolveNativeSubmitBehavior(true, undefined), "newline");
    assert.equal(resolveNativeSubmitBehavior(true, "enter"), "newline");
    assert.equal(resolveNativeSubmitBehavior(true, "send"), "submit");
    assert.equal(resolveNativeSubmitBehavior(true, "done"), "blurAndSubmit");
    assert.equal(resolveNativeSubmitBehavior(false, undefined), "blurAndSubmit");
    assert.equal(resolveNativeSubmitBehavior(false, "search"), "blurAndSubmit");
    assert.equal(resolveNativeSubmitBehavior(false, "enter"), "submit");
    assert.equal(resolveNativeSubmitBehavior(false, "next"), "submit");

    const keys: string[] = [];
    const isPrevented = TextInputPrimitiveController.sendNativeEnter((event) => {
      keys.push(event.key);
      event.preventDefault();
    });
    assert.deepEqual([keys, isPrevented], [["Enter"], true]);
    assert.equal(TextInputPrimitiveController.sendNativeEnter(onSubmit), false);
  });

  await it("gives React Native the names of `autoComplete` that it knows", () => {
    const { isLiteralInput, resolveNativeAutoComplete } = TextInputPrimitiveController;
    assert.deepEqual(
      [undefined, "on", "off", "email", "shipping street-address", "username webauthn"].map(
        resolveNativeAutoComplete,
      ),
      [undefined, undefined, "off", "email", "street-address", "username"],
    );
    assert.deepEqual(
      [isLiteralInput(false, "email"), isLiteralInput(true, "text"), isLiteralInput(false, "text")],
      [true, true, false],
    );
  });

  await it("reads the height of its rows on React Native from the text and the padding", () => {
    assert.equal(
      TextInputPrimitiveController.resolveNativeRowsHeight(3, {
        lineHeight: 20,
        paddingVertical: 8,
        borderWidth: 1,
      }),
      78,
    );
    assert.equal(
      TextInputPrimitiveController.resolveNativeRowsHeight(2, {
        fontSize: 15,
        padding: 4,
        paddingBottom: 10,
      }),
      50,
    );
  });

  await it("gets its own height back when it stops growing", () => {
    const tree = DomTestController.renderWeb(growingBox("one\ntwo\nthree"));
    const node = tree.getByTestId("notes");
    const restore = layOutTextBoxes(node);
    const render = (style: { readonly height?: number }): string => {
      tree.rerender(growingBox("one\ntwo"));
      assert.equal(node.style.height, "42px");
      tree.rerender(
        createElement(TextInputPrimitive, {
          testId: "notes",
          multiline: true,
          value: "one\ntwo",
          onChangeText: () => {},
          style,
        }),
      );
      return node.style.height;
    };
    try {
      assert.equal(render({}), "");
      assert.equal(render({ height: 90 }), "90px");
    } finally {
      restore();
      tree.unmount();
    }
  });

  await it("leaves a word alone while it is composed, and shows the text of the app afterwards", () => {
    const tree = DomTestController.renderWeb(
      createElement(useRewritingProbe, { rewrite: (text: string) => text.toUpperCase() }),
    );
    try {
      const input = tree.getByTestId("code");
      assert.ok(input instanceof HTMLInputElement);
      input.focus();
      callHandler(input, "onCompositionStart");
      for (const text of ["h", "he", "hey"]) {
        typeText(input, text);
        // Another text here would make the keyboard of an Android phone add the word once more.
        assert.equal(input.value, text);
      }
      callHandler(input, "onCompositionEnd", { data: "hey" });
      assert.equal(input.value, "HEY");
      typeText(input, "HEY y");
      assert.equal(input.value, "HEY Y");

      // Firefox reports a text that is chosen at the end only after the composition.
      callHandler(input, "onCompositionStart");
      typeText(input, "HEY Yo");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
        input,
        "HEY You",
      );
      callHandler(input, "onCompositionEnd", { data: "You" });
      assert.equal(input.value, "HEY You");
      callHandler(input, "onChange");
      assert.equal(input.value, "HEY YOU");

      // An app may empty the field in the middle of a word, for example when it sends the text.
      callHandler(input, "onCompositionStart");
      typeText(input, "bye");
      act(() => {
        tree.query("button")?.click();
      });
      assert.equal(input.value, "");
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the cursor where people type, whatever the app makes of the text", () => {
    const tree = DomTestController.renderWeb(
      createElement(useRewritingProbe, {
        rewrite: (text: string) =>
          text
            .replaceAll(/[^\dA-Z]/giu, "")
            .slice(0, 10)
            .toUpperCase()
            .replaceAll(/.{3}(?=.)/gu, "$& "),
      }),
    );
    try {
      const input = tree.getByTestId("code");
      assert.ok(input instanceof HTMLInputElement);
      input.focus();
      const readAfter = (text: string, caret?: number): readonly [string, number | null] => {
        typeText(input, text, caret);
        return [input.value, input.selectionStart];
      };
      assert.deepEqual(readAfter("abcdef123"), ["ABC DEF 123", 11]);
      assert.deepEqual(readAfter("ABC DxEF 123", 6), ["ABC DXE F12 3", 6], "an x is added");
      assert.deepEqual(readAfter("ABC DXyE F12 3", 7), ["ABC DXY EF1 2", 7], "the 3 is cut off");
      assert.deepEqual(readAfter("ABC DXY zEF1 2", 9), ["ABC DXY ZEF 1", 9]);
      assert.deepEqual(readAfter("ABC DX?Y ZEF 1", 7), ["ABC DXY ZEF 1", 6], "a ? is refused");
      assert.deepEqual(readAfter("ABCDXY ZEF 1", 3), ["ABC DXY ZEF 1", 3], "a space comes back");
      assert.deepEqual(readAfter("BC DXY ZEF 1", 0), ["BCD XYZ EF1", 0]);

      const button = tree.query("button");
      act(() => {
        button?.focus();
      });
      typeText(input, "9BC DXY ZEF 1", 1);
      assert.equal(document.activeElement, button, "a field without the focus does not take it");
    } finally {
      tree.unmount();
    }
  });
});
