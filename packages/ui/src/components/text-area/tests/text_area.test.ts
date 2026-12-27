import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { FormField } from "../../../../dist/components/form-field/index.js";
import {
  TextArea,
  TextAreaController,
  TextAreaModel,
  countTextWords,
} from "../../../../dist/components/text-area/index.js";

await describe("TextArea", async () => {
  await it("auto-grows rows up to maxRows, counts words/characters, and fires onSubmitShortcut", () => {
    let submitted = "";
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TextArea, {
          defaultValue: "line one\nline two\nline three\nline four\nline five",
          rows: 2,
          maxRows: 4,
          autoGrow: true,
          maxLength: 100,
          countMode: "both",
          testId: "bio-area",
          onSubmitShortcut: (val) => {
            submitted = val;
          },
        }),
      ),
    );

    try {
      const textarea = tree.getByTestId("bio-area");
      assert.equal(textarea.getAttribute("rows"), "4");

      const counter = tree.getByTestId("bio-area-counter");
      assert.ok(counter.textContent.includes("10 words"));
      assert.ok(counter.textContent.includes("/100"));

      act(() => {
        const keyEvent = new KeyboardEvent("keydown", {
          key: "Enter",
          metaKey: true,
          bubbles: true,
          cancelable: true,
        });
        textarea.dispatchEvent(keyEvent);
      });
      assert.equal(submitted, "line one\nline two\nline three\nline four\nline five");
    } finally {
      tree.unmount();
    }
  });

  await it("shows its handle at the end of the lines, inside of a round corner", () => {
    for (const { shape, inset } of [
      { shape: "sharp", inset: "4px" },
      { shape: "pill", inset: "8px" },
    ] as const) {
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          null,
          createElement(TextArea, { resizable: "both", shape, testId: "notes" }),
        ),
      );
      try {
        const { style } = tree.getByTestId("notes-resize-handle");
        assert.equal(style.getPropertyValue("inset-inline-end"), inset, shape);
        assert.equal(style.bottom, inset, shape);
        assert.equal(style.right, "", shape);
      } finally {
        tree.unmount();
      }
    }
  });

  await it("keeps its width on the first pull at the handle, and never gets wider than its place", () => {
    const tree = DomTestController.renderWeb(createElement("div"));
    try {
      Object.defineProperty(HTMLElement.prototype, "getBoundingClientRect", {
        configurable: true,
        value: () => ({ x: 0, y: 0, left: 0, top: 0, width: 640, height: 120 }),
      });
      tree.rerender(
        createElement(
          VolouxProvider,
          null,
          createElement(TextArea, { resizable: "both", testId: "notes" }),
        ),
      );
      const handle = tree.getByTestId("notes-resize-handle");
      const drag = (type: string, clientX: number): void => {
        act(() => {
          handle.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              button: 0,
              clientX,
              clientY: 100,
              pointerId: 1,
            }),
          );
        });
      };
      const widthInHud = (): string =>
        tree.getByTestId("notes-resize-hud").textContent.replace(/ ×.*$/u, "");
      drag("pointerdown", 630);
      drag("pointermove", 620);
      assert.equal(widthInHud(), "630");
      drag("pointermove", 900);
      assert.equal(widthInHud(), "640");
      drag("pointerup", 900);
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, "getBoundingClientRect");
      tree.unmount();
    }
  });

  await it("renders invalid and disabled states on SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(TextArea, { label: "Notes", invalid: true, disabled: true, rows: 5 }),
      ),
    );
    assert.ok(html.includes('aria-invalid="true"'));
    assert.ok(html.includes('rows="5"'));
    assert.ok(html.includes("disabled"));
  });

  await it("merges its own describedby ids with the surrounding FormField's", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          FormField,
          { label: "Bio", hint: "Markdown is supported", fieldId: "bio" },
          createElement(TextArea, { ariaDescribedBy: "extra-help" }),
        ),
      ),
    );
    assert.ok(html.includes('aria-describedby="extra-help bio-hint"'));
  });

  await it("manages value, auto-grow rows, and counter label via TextAreaModel and TextAreaController", () => {
    const model = new TextAreaModel("hello world", false);
    const controller = new TextAreaController(model);
    let submitted = "";
    controller.syncTextAreaOptions({
      controlled: false,
      onSubmitShortcut: (val) => {
        submitted = val;
      },
    });
    assert.equal(countTextWords("hello world"), 2);
    assert.equal(TextAreaController.computeRows("a\nb\nc\nd", 2, 3, true), 3);
    assert.equal(
      TextAreaController.formatCounterLabel("hello world", "both", 20),
      "2 words · 11/20",
    );
    let prevented = false;
    assert.equal(
      controller.handleKeyDown({
        key: "Enter",
        metaKey: true,
        ctrlKey: false,
        preventDefault: () => {
          prevented = true;
        },
      }),
      true,
    );
    assert.equal(prevented, true);
    assert.equal(submitted, "hello world");
  });
});
