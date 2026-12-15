import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { dispatchKey, renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { TagInput } from "../../../../dist/components/tag-input/index.js";

function setInputValue(element: HTMLElement, nextValue: string): void {
  if (!(element instanceof HTMLInputElement)) {
    throw new TypeError("Expected HTMLInputElement");
  }
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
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

await describe("TagInput", async () => {
  await it("creates tags via delimiters, rejects duplicates, and supports backspace highlight-then-delete", () => {
    let latestTags: readonly string[] = [];

    const tree = renderWeb(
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

      dispatchKey(input, "Backspace");
      assert.deepEqual(latestTags, ["react", "typescript"]);
      assert.equal(tree.getByTestId("tags-chip-typescript").getAttribute("aria-selected"), "true");

      dispatchKey(input, "Backspace");
      assert.deepEqual(latestTags, ["react"]);

      act(() => {
        tree.getByTestId("tags-remove-react").click();
      });
      assert.deepEqual(latestTags, []);
    } finally {
      tree.unmount();
    }
  });

  await it("renders initial tags in SSR", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" } },
        createElement(TagInput, { defaultTags: ["design", "systems"] }),
      ),
    );
    assert.ok(html.includes("design"));
    assert.ok(html.includes("systems"));
  });
});
