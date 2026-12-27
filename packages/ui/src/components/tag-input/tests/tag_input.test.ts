import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  splitTagCandidates,
  TagInput,
  TagInputController,
  TagInputModel,
} from "../../../../dist/components/tag-input/index.js";

/** Calls a handler that React has for an element. */
function callHandler(element: HTMLElement, name: string, event: object = {}): void {
  const propsKey = Object.keys(element).find((key) => key.startsWith("__reactProps$"));
  if (propsKey === undefined) {
    throw new Error("React props not found on element");
  }
  const reactProps: unknown = Reflect.get(element, propsKey);
  if (typeof reactProps === "object" && reactProps !== null && name in reactProps) {
    const handler: unknown = Reflect.get(reactProps, name);
    if (typeof handler === "function") {
      act(() => {
        Reflect.apply(handler, undefined, [{ ...event, currentTarget: element, target: element }]);
      });
    }
  }
}

function setInputValue(element: HTMLElement, nextValue: string): void {
  if (!(element instanceof HTMLInputElement)) {
    throw new TypeError("Expected HTMLInputElement");
  }
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
  descriptor?.set?.call(element, nextValue);
  callHandler(element, "onChange");
}

/** Sends a touch event with one finger and returns whether its default was prevented. */
function touch(element: HTMLElement, type: string, clientX: number, clientY: number): boolean {
  const event = new Event(type, { bubbles: true, cancelable: true, composed: true });
  Object.defineProperty(event, "touches", { value: [{ clientX, clientY }] });
  act(() => {
    element.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

await describe("TagInput", async () => {
  await it("creates tags via delimiters, rejects duplicates, and supports backspace highlight-then-delete", () => {
    let latestTags: readonly string[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TagInput, {
          defaultTags: ["react"],
          maxTags: 3,
          testId: "tags",
          onChange: (next) => {
            latestTags = next;
          },
        }),
      ),
    );

    try {
      const input = tree.getByTestId("tags-input");

      setInputValue(input, "typescript,");
      assert.deepEqual(latestTags, ["react", "typescript"]);

      setInputValue(input, "React,");
      assert.deepEqual(latestTags, ["react", "typescript"]);
      const feedback = tree.getByTestId("tags-feedback");
      assert.ok(feedback.textContent.includes("Duplicate"));

      DomTestController.dispatchKey(input, "Backspace");
      assert.deepEqual(latestTags, ["react", "typescript"]);
      assert.equal(tree.getByTestId("tags-chip-typescript").getAttribute("aria-selected"), "true");

      DomTestController.dispatchKey(input, "Backspace");
      assert.deepEqual(latestTags, ["react"]);

      act(() => {
        tree.getByTestId("tags-remove-react").click();
      });
      assert.deepEqual(latestTags, []);
    } finally {
      tree.unmount();
    }
  });

  await it("opens the editor with two clicks on a tag, not with those on remove buttons", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(TagInput, { defaultTags: ["one", "two", "three"], testId: "tags" }),
      ),
    );
    /** Clicks an element, and returns whether the editor is open afterwards. */
    const click = (testId: string): boolean => {
      act(() => {
        tree.getByTestId(testId).click();
      });
      return tree.query('[data-testid="tags-edit-three"]') !== null;
    };
    try {
      assert.equal(click("tags-remove-one"), false);
      assert.equal(click("tags-remove-two"), false);
      assert.equal(click("tags-chip-three"), false);
      assert.equal(click("tags-chip-three"), true);
    } finally {
      tree.unmount();
    }
  });

  await it("splits a text that was typed with an input method once it is finished", () => {
    let latestTags: readonly string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(TagInput, {
          testId: "tags",
          onChange: (next) => {
            latestTags = next;
          },
        }),
      ),
    );
    try {
      const input = tree.getByTestId("tags-input");
      callHandler(input, "onCompositionStart");
      setInputValue(input, "あ,い");
      assert.equal(latestTags.length, 0, "the word is still being chosen");
      callHandler(input, "onCompositionEnd", { data: "あ,い" });
      assert.deepEqual(latestTags, ["あ"]);
      assert.equal(input.getAttribute("value"), "い");

      // Firefox reports a word that is chosen at the end only after the composition.
      callHandler(input, "onCompositionStart");
      setInputValue(input, "いう,");
      callHandler(input, "onCompositionEnd", { data: "言う," });
      assert.deepEqual(latestTags, ["あ"]);
      setInputValue(input, "言う,");
      assert.deepEqual(latestTags, ["あ", "言う"]);
    } finally {
      tree.unmount();
    }
  });

  await it("renders initial tags in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(TagInput, { defaultTags: ["design", "systems"] }),
      ),
    );
    assert.ok(html.includes("design"));
    assert.ok(html.includes("systems"));
  });

  await it("stays keyboard-operable at the tag limit and focuses the inline editor on F2", () => {
    let latestTags: readonly string[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TagInput, {
          defaultTags: ["react", "vue", "svelte"],
          maxTags: 3,
          id: "tag-field",
          testId: "limit",
          onChange: (next) => {
            latestTags = next;
          },
        }),
      ),
    );

    try {
      const doc = tree.container.ownerDocument;
      const input = tree.getByTestId("limit-input");
      assert.equal(tree.container.querySelectorAll("#tag-field").length, 1);
      assert.equal(input.hasAttribute("disabled"), false);
      assert.equal(input.hasAttribute("readonly"), true);

      DomTestController.dispatchKey(input, "Backspace");
      DomTestController.dispatchKey(input, "Backspace");
      assert.deepEqual(latestTags, ["react", "vue"]);

      const chip = tree.getByTestId("limit-chip-react");
      DomTestController.dispatchKey(chip, "F2");
      const editor = tree.getByTestId("limit-edit-react");
      assert.equal(doc.activeElement, editor);

      DomTestController.dispatchKey(editor, "Escape");
      assert.equal(tree.container.querySelector('[data-testid="limit-edit-react"]'), null);
      assert.equal(doc.activeElement, tree.getByTestId("limit-chip-react"));
      assert.deepEqual(latestTags, ["react", "vue"]);
    } finally {
      tree.unmount();
    }
  });

  await it("drops a dragged tag where the pointer is, also in several lines", () => {
    // Two lines of three tags, each 50px wide with 10px between them.
    const chipNodes = new Map(
      [0, 1, 2, 3, 4, 5].map((index) => [
        index,
        {
          getBoundingClientRect: () => ({
            left: (index % 3) * 60,
            top: Math.floor(index / 3) * 30,
            width: 50,
            height: 24,
          }),
        },
      ]),
    );
    const drop = (fromIndex: number, clientX: number, clientY: number, isRtl = false): number =>
      TagInputController.resolveDropIndex(
        { clientX, clientY },
        { fromIndex, tagCount: 6, chipNodes, isRtl },
      );
    assert.equal(drop(0, 20, 10), 0, "a tag that is dropped on itself stays");
    assert.equal(drop(0, 80, 10), 0, "before the middle of the next tag");
    assert.equal(drop(0, 90, 10), 1, "after it");
    assert.equal(drop(0, 140, 10), 1);
    assert.equal(drop(0, 20, 40), 2, "at the start of the second line");
    assert.equal(drop(0, 90, 40), 4);
    assert.equal(drop(0, 400, 80), 5, "below the last line");
    assert.equal(drop(5, 10, 10), 0);
    assert.equal(drop(4, 170, 40), 5);
    assert.equal(drop(0, 20, 10, true), 2, "the lines start at the right");
    assert.equal(drop(2, 160, 10, true), 0);
  });

  await it("keeps the page from scrolling while a finger drags a tag to another line", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TagInput, { defaultTags: ["one", "two"], testId: "tags" }),
      ),
    );
    try {
      const chip = tree.getByTestId("tags-chip-one");
      assert.ok(chip instanceof HTMLElement);
      const isPageHeld = (moves: ReadonlyArray<readonly [number, number]>): boolean[] => {
        touch(chip, "touchstart", 10, 10);
        const held = moves.map(([x, y]) => touch(chip, "touchmove", x, y));
        touch(chip, "touchend", 10, 10);
        return held;
      };
      assert.deepEqual(
        isPageHeld([
          [20, 12],
          [40, 60],
        ]),
        [true, true],
      );
      assert.deepEqual(
        isPageHeld([
          [12, 20],
          [40, 60],
        ]),
        [false, false],
        "the page scrolls",
      );
    } finally {
      tree.unmount();
    }
  });

  await it("splits, adds, edits, and reorders tags via TagInputModel and TagInputController", () => {
    assert.deepEqual(splitTagCandidates("alpha,beta,", [","]), {
      committed: ["alpha", "beta"],
      remainder: "",
    });
    const model = new TagInputModel(["alpha"], false);
    const controller = new TagInputController(model);
    controller.addCandidates(["beta", "alpha"]);
    assert.deepEqual(controller.getState().tags, ["alpha", "beta"]);
    assert.equal(controller.getState().feedback?.includes("Duplicate"), true);
    controller.handleReorderTag(0, 1, true);
    assert.deepEqual(controller.getState().tags, ["beta", "alpha"]);
  });
});
