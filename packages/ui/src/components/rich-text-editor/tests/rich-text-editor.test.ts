import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchKey, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { RichTextEditor } from "../../../../dist/components/rich-text-editor/index.js";

function setTextAreaValue(element: HTMLElement, nextValue: string): void {
  if (!(element instanceof HTMLTextAreaElement)) {
    throw new TypeError("Expected HTMLTextAreaElement");
  }
  const descriptor = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value");
  descriptor?.set?.call(element, nextValue);
  const propsKey = Object.keys(element).find((key) => key.startsWith("__reactProps$"));
  if (propsKey === undefined) {
    throw new Error("React props not found on element");
  }
  const reactProps: unknown = Reflect.get(element, propsKey);
  if (typeof reactProps === "object" && reactProps !== null && "onChange" in reactProps) {
    const handler: unknown = Reflect.get(reactProps, "onChange");
    if (typeof handler === "function") {
      act(() => {
        Reflect.apply(handler, undefined, [{ target: element, currentTarget: element }]);
      });
    }
  }
}

await describe("RichTextEditor", async () => {
  await it("applies toolbar formatting, handles slash commands, and supports undo/redo", () => {
    const historyValues: string[] = [];

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(RichTextEditor, {
          defaultValue: "Hello",
          testId: "rte",
          onChange: (next) => {
            historyValues.push(next);
          },
        }),
      ),
    );

    try {
      act(() => {
        tree.getByTestId("rte-format-bold").click();
      });
      assert.equal(historyValues.at(-1), "Hello **bold**");

      act(() => {
        tree.getByTestId("rte-undo").click();
      });
      assert.equal(historyValues.at(-1), "Hello");

      act(() => {
        tree.getByTestId("rte-redo").click();
      });
      assert.equal(historyValues.at(-1), "Hello **bold**");

      const input = tree.getByTestId("rte-input");
      setTextAreaValue(input, "Notes /head");

      const slashMenu = tree.getByTestId("rte-slash-menu");
      assert.ok(slashMenu.textContent.includes("Heading"));

      act(() => {
        tree.getByTestId("rte-slash-heading").click();
      });
      assert.ok((historyValues.at(-1) ?? "").includes("## Heading"));
    } finally {
      tree.unmount();
    }
  });

  await it("renders toolbar and editor in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(RichTextEditor, { defaultValue: "Draft document" }),
      ),
    );
    assert.ok(html.includes("Draft document"));
    assert.ok(html.includes("Undo"));
    assert.ok(html.includes("Redo"));
  });
  await it("drives its history from Ctrl+Z / Ctrl+Shift+Z and links the slash menu to the textarea", () => {
    const values: string[] = [];
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(RichTextEditor, {
          defaultValue: "Hello",
          id: "rte-field",
          testId: "rte-kb",
          onChange: (next) => {
            values.push(next);
          },
        }),
      ),
    );

    try {
      assert.equal(tree.container.querySelectorAll("#rte-field").length, 1);
      act(() => {
        tree.getByTestId("rte-kb-format-bold").click();
      });
      const input = tree.getByTestId("rte-kb-input");

      dispatchKey(input, "z", { ctrlKey: true });
      assert.equal(values.at(-1), "Hello");
      dispatchKey(input, "z", { ctrlKey: true, shiftKey: true });
      assert.equal(values.at(-1), "Hello **bold**");

      setTextAreaValue(input, "Notes /");
      const activeId = input.getAttribute("aria-activedescendant") ?? "";
      assert.ok(activeId.endsWith("-heading"));
      assert.equal(input.getAttribute("aria-controls"), tree.getByTestId("rte-kb-slash-menu").id);
      assert.equal(tree.getByTestId("rte-kb-slash-heading").getAttribute("id"), activeId);
    } finally {
      tree.unmount();
    }
  });
});
