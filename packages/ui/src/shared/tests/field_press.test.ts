import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DomTestController } from "@voloux/test-utils";

import { FieldPressController, FieldReachStyleResolver } from "../../../dist/shared/index.js";

import type { DomEnvironment } from "@voloux/test-utils";

/** A frame with the given content, whose presses go to its field. */
function createFrame(env: DomEnvironment, html: string): HTMLElement {
  const frame = env.document.createElement("div");
  frame.innerHTML = html;
  env.document.body.append(frame);
  FieldPressController.observe(frame);
  return frame;
}

function find(frame: HTMLElement, selector: string): HTMLElement {
  const found = frame.querySelector<HTMLElement>(selector);
  assert.ok(found !== null, `expected ${selector}`);
  return found;
}

function findField(frame: HTMLElement): HTMLInputElement | HTMLTextAreaElement {
  const found = frame.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    "input:not([type]), textarea",
  );
  assert.ok(found !== null, "expected a field");
  return found;
}

/** A part of a date, as people type it. */
function datePart(id: string): string {
  return `<b id="${id}" role="spinbutton" tabindex="0">1</b>`;
}

function placeAt(node: HTMLElement, left: number, right: number): void {
  const rect = {
    bottom: 30,
    height: 20,
    left,
    right,
    top: 10,
    width: right - left,
    x: left,
    y: 10,
  };
  Object.defineProperty(node, "getBoundingClientRect", { configurable: true, value: () => rect });
}

/** Presses with the mouse. Returns whether the browser moves the focus itself. */
function press(target: Element, init: MouseEventInit = {}): boolean {
  return target.dispatchEvent(
    new MouseEvent("mousedown", { bubbles: true, cancelable: true, ...init }),
  );
}

/** Makes the browser tell which letter is at a point, and records the points. */
function answerWith(
  env: DomEnvironment,
  answer: (x: number, y: number) => { readonly offsetNode: unknown; readonly offset: number },
): readonly string[] {
  const asked: string[] = [];
  Object.defineProperty(env.document, "caretPositionFromPoint", {
    configurable: true,
    value: (x: number, y: number) => {
      asked.push(`${String(x)},${String(y)}`);
      return answer(x, y);
    },
  });
  return asked;
}

await describe("FieldPressController", async () => {
  await it("takes the click of an area that keeps the press for a drag", () => {
    const env = DomTestController.createDomEnv();
    try {
      const frame = createFrame(
        env,
        `<input value="12"><span data-vx-press-area="true">EUR</span>`,
      );
      const field = findField(frame);
      find(frame, "span").click();
      assert.equal(env.document.activeElement, field);
      // The cursor of a field that has the focus stays where it is.
      field.setSelectionRange(1, 1);
      find(frame, "span").click();
      assert.equal(field.selectionStart, 1);
    } finally {
      env.dispose();
    }
  });

  await it("puts the cursor into the field after a press beside it", () => {
    const env = DomTestController.createDomEnv();
    try {
      const frame = createFrame(env, `<span>https://</span><input value="voloux">`);
      const field = findField(frame);
      field.setSelectionRange(0, 0);
      const browserMovesFocus = press(find(frame, "span"));
      assert.equal(browserMovesFocus, false);
      assert.equal(env.document.activeElement, field);
      // Browsers that do not tell where a letter is get the cursor at the end.
      assert.equal(field.selectionStart, 6);

      field.blur();
      press(frame);
      assert.equal(env.document.activeElement, field);
    } finally {
      env.dispose();
    }
  });

  await it("puts it next to the letter that is closest to the press", () => {
    const env = DomTestController.createDomEnv();
    try {
      const frame = createFrame(env, `<input value="voloux">`);
      const field = findField(frame);
      placeAt(field, 100, 200);
      const asked = answerWith(env, (x) => ({ offsetNode: field, offset: x < 150 ? 0 : 4 }));
      press(frame, { clientX: 20, clientY: 5 });
      assert.equal(field.selectionStart, 0);
      press(frame, { clientX: 400, clientY: 45 });
      assert.equal(field.selectionStart, 4);
      press(frame, { clientX: 20, shiftKey: true });
      assert.equal(field.selectionStart, 4, "Shift would select up to there");
      assert.deepEqual(asked, ["101,20", "199,20"], "on the line of text");
    } finally {
      env.dispose();
    }
  });

  await it("places it again where the field shows another text while it is edited", async () => {
    const env = DomTestController.createDomEnv();
    try {
      const frame = createFrame(env, `<input value="1,234.50">`);
      const field = findField(frame);
      placeAt(field, 100, 200);
      answerWith(env, () => ({ offsetNode: field, offset: field.value.length - 1 }));
      field.addEventListener("focus", () => {
        queueMicrotask(() => {
          field.value = "1234.50";
          field.setSelectionRange(0, 0);
        });
      });
      press(frame, { clientX: 400 });
      await Promise.resolve();
      assert.equal(field.value, "1234.50");
      assert.equal(field.selectionStart, 6);
    } finally {
      env.dispose();
    }
  });

  await it("keeps the cursor of a text with several lines where the browser does not tell", () => {
    const env = DomTestController.createDomEnv();
    try {
      const frame = createFrame(env, `<textarea>One\nTwo</textarea>`);
      const field = findField(frame);
      field.setSelectionRange(2, 2);
      press(frame);
      assert.equal(env.document.activeElement, field);
      assert.equal(field.selectionStart, 2);
    } finally {
      env.dispose();
    }
  });

  await it("chooses the closest field, and the closest part of a date", () => {
    const env = DomTestController.createDomEnv();
    try {
      const frame = createFrame(env, `${datePart("day")}<i>/</i>${datePart("year")}`);
      placeAt(find(frame, "#day"), 10, 30);
      placeAt(find(frame, "#year"), 40, 80);
      press(frame, { clientX: 4, clientY: 20 });
      assert.equal(env.document.activeElement?.id, "day");
      press(find(frame, "i"), { clientX: 38, clientY: 20 });
      assert.equal(env.document.activeElement.id, "year");
    } finally {
      env.dispose();
    }
  });

  await it("leaves the presses of controls, other buttons, and disabled fields to the browser", () => {
    const env = DomTestController.createDomEnv();
    try {
      const content = `<button><i>x</i></button><input type="file"><input id="text"><em>.com</em>`;
      const frame = createFrame(env, content);
      const field = findField(frame);
      assert.ok(press(field), "the field itself");
      assert.ok(press(find(frame, "i")), "a button in the frame");
      assert.ok(press(find(frame, "em"), { button: 2 }), "the right button of a mouse");
      field.disabled = true;
      assert.ok(press(find(frame, "em")), "a disabled field");
      assert.equal(env.document.activeElement, env.document.body);
      // Frames of React Native have no such events.
      assert.doesNotThrow(() => {
        FieldPressController.observe({ measure: () => undefined });
        FieldPressController.observe(null);
      });
    } finally {
      env.dispose();
    }
  });
});

await describe("FieldReachStyleResolver", async () => {
  await it("moves the padding of a frame into the field without moving the text", () => {
    assert.deepEqual(FieldReachStyleResolver.resolve({ start: 12 }), {
      alignSelf: "stretch",
      marginInlineStart: -12,
      marginInlineEnd: 0,
      paddingInlineStart: 12,
      paddingInlineEnd: 0,
    });
    assert.deepEqual(FieldReachStyleResolver.resolvePadding({ end: 8, own: 2, block: 10 }), {
      paddingInlineStart: 2,
      paddingInlineEnd: 10,
      paddingBlock: 10,
    });
    assert.deepEqual(FieldReachStyleResolver.resolveBox({ block: 10 }), {
      alignSelf: "stretch",
      marginInlineStart: 0,
      marginInlineEnd: 0,
      marginBlock: -10,
    });
  });
});
