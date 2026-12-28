import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DomTestController } from "@voloux/test-utils";

import { DomInteractionController } from "../../../dist/shared/index.js";

import type { BoundingRect } from "@voloux/ui/core";

function placeAt(node: HTMLElement, rect: BoundingRect): void {
  Object.defineProperty(node, "getBoundingClientRect", { configurable: true, value: () => rect });
}

/** Whether a press on the element leaves the focus where it is. */
function keepsFocusAt(target: Element): boolean {
  let isPrevented = false;
  DomInteractionController.keepFocus({
    target,
    preventDefault: () => {
      isPrevented = true;
    },
  });
  return isPrevented;
}

/** Whether a key press in the element is kept from a form around it. */
function keepsKey(target: Element, press: Partial<KeyboardEventInit>): boolean {
  let isPrevented = false;
  DomInteractionController.keepEnter({
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    key: "Enter",
    ...press,
    target,
    preventDefault: () => {
      isPrevented = true;
    },
  });
  return isPrevented;
}

async function waitForFrame(): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 40);
  });
}

function nativeViewAt(top: number, height: number): object {
  return {
    measure: (done: (...values: readonly number[]) => void): void => {
      done(0, 0, 300, height, 0, top);
    },
  };
}

await describe("DomInteractionController", async () => {
  await it("finds elements in the same document or shadow root, and scrolls to them", () => {
    const env = DomTestController.createDomEnv();
    try {
      const host = env.document.createElement("div");
      env.document.body.append(host);
      const shadow = host.attachShadow({ mode: "open" });
      const field = env.document.createElement("input");
      const option = env.document.createElement("div");
      option.id = "option-1";
      shadow.append(field, option);

      assert.ok(DomInteractionController.findElementById("option-1", field) === option);
      assert.ok(DomInteractionController.findElementById("option-1", host) === null);
      assert.ok(DomInteractionController.findElementById("option-1", null) === null);

      const calls: unknown[] = [];
      Object.defineProperty(option, "scrollIntoView", {
        value: (options: unknown) => {
          calls.push(options);
        },
      });
      DomInteractionController.scrollIntoView(option);
      DomInteractionController.scrollIntoView(null);
      DomInteractionController.scrollIntoView(option, { isCentered: true, isSmooth: true });
      assert.deepEqual(calls, [{ block: "nearest" }, { block: "center", behavior: "smooth" }]);

      const scrolls: unknown[] = [];
      Object.defineProperty(host, "scrollTo", {
        value: (options: unknown) => {
          scrolls.push(options);
        },
      });
      DomInteractionController.scrollToTop(host);
      DomInteractionController.scrollToTop(null);
      assert.deepEqual(scrolls, [{ top: 0, y: 0, animated: false }]);
    } finally {
      env.dispose();
    }
  });

  await it("scrolls sideways from the side where the content starts", () => {
    const env = DomTestController.createDomEnv();
    const scrolls: unknown[] = [];
    const scrollTo = (options: unknown): void => {
      scrolls.push(options);
    };
    try {
      const area = env.document.createElement("div");
      Object.defineProperty(area, "scrollTo", { value: scrollTo });
      DomInteractionController.scrollToInlineOffset(area, 120, false);
      DomInteractionController.scrollToInlineOffset(area, 120, true);
      DomInteractionController.scrollToInlineOffset({ scrollTo }, 120, false);
      DomInteractionController.scrollToInlineOffset({ scrollTo }, 120, true);
      DomInteractionController.scrollToInlineOffset(null, 120, false);
      assert.deepEqual(scrolls, [{ left: 120 }, { left: -120 }, { x: 120, animated: false }]);
    } finally {
      env.dispose();
    }
  });

  await it("scrolls to views of React Native as far as needed", () => {
    const scrolls: unknown[] = [];
    const area = {
      ...nativeViewAt(100, 200),
      scrollTop: 40,
      scrollTo: (options: unknown): void => {
        scrolls.push(options);
      },
    };
    const optionAt = (top: number): object => ({
      ...nativeViewAt(top, 32),
      parentElement: { parentElement: area },
    });
    DomInteractionController.scrollIntoView(optionAt(120));
    assert.deepEqual(scrolls, [], "it is in view");
    DomInteractionController.scrollIntoView(optionAt(300));
    DomInteractionController.scrollIntoView(optionAt(90));
    DomInteractionController.scrollIntoView({ ...nativeViewAt(500, 32), parentElement: null });
    DomInteractionController.scrollIntoView(optionAt(300), { isCentered: true });
    assert.deepEqual(scrolls, [
      { x: 0, y: 72, animated: false },
      { x: 0, y: 30, animated: false },
      { x: 0, y: 156, animated: false },
    ]);

    // A card in a board that scrolls sideways.
    const board = { ...nativeViewAt(100, 200), scrollLeft: 50, scrollTo: area.scrollTo };
    DomInteractionController.scrollIntoView({
      measure: (done: (...values: readonly number[]) => void): void => {
        done(0, 0, 80, 40, 260, 120);
      },
      parentElement: board,
    });
    assert.deepEqual(scrolls.slice(3), [{ x: 90, y: 0, animated: false }]);

    const option = { nativeID: "option-1" };
    const list = {
      getRootNode: () => ({ getElementById: (id: string) => (id === "option-1" ? option : null) }),
    };
    assert.ok(DomInteractionController.findElementById("option-1", list) === option);
    assert.ok(DomInteractionController.findElementById("option-2", list) === null);
  });

  await it("keeps the focus where it is unless a text field is pressed, and selects its text", () => {
    const env = DomTestController.createDomEnv();
    try {
      const field = env.document.createElement("input");
      field.value = "Quarterly report";
      const option = env.document.createElement("div");
      env.document.body.append(field, option);

      assert.equal(keepsFocusAt(option), true);
      assert.equal(keepsFocusAt(field), false);

      DomInteractionController.selectText(field);
      assert.equal(field.selectionStart, 0);
      assert.equal(field.selectionEnd, field.value.length);
      DomInteractionController.selectText(undefined);
    } finally {
      env.dispose();
    }
  });

  await it("keeps Enter in a text field from the form around it, but not from other controls", () => {
    const env = DomTestController.createDomEnv();
    try {
      const field = env.document.createElement("input");
      const button = env.document.createElement("button");
      env.document.body.append(field, button);

      assert.equal(keepsKey(field, {}), true);
      assert.equal(keepsKey(field, { shiftKey: true }), true);
      assert.equal(keepsKey(field, { key: "a" }), false);
      assert.equal(keepsKey(button, {}), false, "Enter presses a button");
      assert.equal(keepsKey(field, { isComposing: true }), false, "it only ends a composed word");
      assert.equal(keepsKey(field, { metaKey: true }), false, "it may be a shortcut of the app");
      assert.equal(keepsKey(field, { ctrlKey: true }), false);
      assert.equal(keepsKey(field, { altKey: true }), false);
    } finally {
      env.dispose();
    }
  });

  await it("keeps the focus in a panel when a place beside its controls is pressed", () => {
    const env = DomTestController.createDomEnv();
    try {
      env.document.body.innerHTML = `
        <input id="field">
        <div id="panel">
          <button id="day">1</button><button id="next">2</button><i id="week">Mo</i>
          <div data-vx-press-area="true"><i id="track"></i></div>
        </div>`;
      const find = (id: string): HTMLElement => {
        const found = env.document.querySelector<HTMLElement>(`#${id}`);
        assert.ok(found !== null);
        return found;
      };
      const keepsFocus = (target: string): boolean => {
        let isPrevented = false;
        const event = {
          target: find(target),
          currentTarget: find("panel"),
          preventDefault: (): void => {
            isPrevented = true;
          },
        };
        DomInteractionController.keepFocusInside(event);
        return isPrevented;
      };
      find("day").focus();
      assert.equal(keepsFocus("week"), true);
      assert.equal(keepsFocus("track"), true, "it belongs to a control, but takes no focus");
      assert.equal(keepsFocus("next"), false, "a control takes the focus");
      find("field").focus();
      assert.equal(keepsFocus("week"), false, "the focus is elsewhere");
    } finally {
      env.dispose();
    }
  });

  await it("tells which elements cannot be seen, and measures drawings too", () => {
    const env = DomTestController.createDomEnv();
    try {
      const widths: Array<number | "hidden"> = [];
      const measure = (node: unknown): void => {
        DomInteractionController.measureElement(
          node,
          ({ width }) => {
            widths.push(width);
          },
          () => {
            widths.push("hidden");
          },
        );
      };
      const drawing = env.document.createElementNS("http://www.w3.org/2000/svg", "svg");
      env.document.body.append(drawing);
      measure(drawing);
      Object.defineProperty(drawing, "getBoundingClientRect", {
        value: () => ({ x: 10, y: 10, width: 24, height: 24 }),
      });
      measure(drawing);
      measure({ nothing: "to measure" });
      assert.deepEqual(widths, ["hidden", 24, "hidden"]);
    } finally {
      env.dispose();
    }
  });

  await it("measures elements of the browser and of React Native, once they have a size", () => {
    const env = DomTestController.createDomEnv();
    try {
      const rects: BoundingRect[] = [];
      const report = (rect: BoundingRect): void => {
        rects.push(rect);
      };
      const node = env.document.createElement("div");
      env.document.body.append(node);
      DomInteractionController.measureElement(node, report);
      assert.deepEqual(rects, []);

      placeAt(node, { x: 8, y: 16, width: 120, height: 32 });
      DomInteractionController.measureElement(node, report);

      const nativeNode = {
        measureInWindow: (done: (x: number, y: number, w: number, h: number) => void): void => {
          done(4, 90, 300, 44);
        },
      };
      DomInteractionController.measureElement(nativeNode, report);
      DomInteractionController.measureElement(null, report);
      assert.deepEqual(rects, [
        { x: 8, y: 16, width: 120, height: 32 },
        { x: 4, y: 90, width: 300, height: 44 },
      ]);
    } finally {
      env.dispose();
    }
  });

  await it("reports an element that moves, until it is told to stop", async () => {
    const env = DomTestController.createDomEnv();
    try {
      const tops: number[] = [];
      const node = env.document.createElement("div");
      env.document.body.append(node);
      placeAt(node, { x: 0, y: 200, width: 120, height: 32 });
      const stop = DomInteractionController.watchElement(node, (rect) => {
        tops.push(rect.y);
      });
      env.document.dispatchEvent(new Event("scroll"));
      await waitForFrame();
      assert.deepEqual(tops, [200], "it has not moved");

      placeAt(node, { x: 0, y: 150, width: 120, height: 32 });
      env.document.dispatchEvent(new Event("scroll"));
      await waitForFrame();
      assert.deepEqual(tops, [200, 150]);

      stop();
      placeAt(node, { x: 0, y: 90, width: 120, height: 32 });
      env.document.dispatchEvent(new Event("scroll"));
      await waitForFrame();
      assert.deepEqual(tops, [200, 150]);
    } finally {
      env.dispose();
    }
  });
});
