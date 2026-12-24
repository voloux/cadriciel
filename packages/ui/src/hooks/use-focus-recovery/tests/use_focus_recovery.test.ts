import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement, createRef } from "react";

import { DomTestController } from "@voloux/test-utils";
import { InputModalityController } from "@voloux/ui/core";

import { useFocusRecovery } from "../../../../dist/hooks/use-focus-recovery/index.js";

import type { ReactElement } from "react";

const listRef = createRef<HTMLUListElement>();

function useRemovableList(props: { readonly items: readonly string[] }): ReactElement {
  useFocusRecovery(listRef);
  return createElement(
    "main",
    null,
    createElement("button", { "data-testid": "before", type: "button" }),
    createElement(
      "ul",
      { ref: listRef },
      props.items.map((item) =>
        createElement(
          "li",
          { key: item },
          createElement("button", { "data-testid": item, type: "button" }),
        ),
      ),
    ),
    createElement("button", { "data-testid": "after", type: "button" }),
  );
}

function renderList(items: readonly string[]): {
  readonly focus: (testId: string) => void;
  readonly show: (next: readonly string[]) => void;
  readonly focusedId: () => string | null;
  readonly unmount: () => void;
} {
  const tree = DomTestController.renderWeb(createElement(useRemovableList, { items }));
  InputModalityController.resetForTests("keyboard");
  return {
    focus: (testId): void => {
      tree.getByTestId(testId).focus();
    },
    show: (next): void => {
      tree.rerender(createElement(useRemovableList, { items: next }));
    },
    focusedId: (): string | null => document.activeElement?.getAttribute("data-testid") ?? null,
    unmount: tree.unmount,
  };
}

await describe("useFocusRecovery", async () => {
  await it("focuses the control that took the place of the removed one", () => {
    const list = renderList(["a", "b", "c"]);
    try {
      list.focus("b");
      list.show(["a", "c"]);
      assert.equal(list.focusedId(), "c");

      list.show(["a"]);
      assert.equal(list.focusedId(), "a");

      // A control that reveals others hands over to the first of them.
      list.show(["d", "e"]);
      assert.equal(list.focusedId(), "d");
    } finally {
      list.unmount();
    }
  });

  await it("returns to where focus came from once nothing is left", () => {
    const list = renderList(["a"]);
    try {
      list.focus("before");
      list.focus("a");
      list.show([]);
      assert.equal(list.focusedId(), "before");
    } finally {
      list.unmount();
    }
  });

  await it("leaves focus alone after a pointer press and once the user has left", () => {
    const list = renderList(["a", "b", "c"]);
    try {
      list.focus("a");
      list.focus("after");
      list.show(["b", "c"]);
      assert.equal(list.focusedId(), "after");

      list.focus("b");
      InputModalityController.setModality("pointer");
      list.show(["c"]);
      assert.equal(list.focusedId(), null);
    } finally {
      list.unmount();
      InputModalityController.resetForTests();
    }
  });
});
