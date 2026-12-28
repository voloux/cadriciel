import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement, createRef } from "react";

import { DomTestController } from "@voloux/test-utils";
import { InputModalityController } from "@voloux/ui/core";

import { useActiveOptionScroll } from "../../../../dist/hooks/use-active-option-scroll/index.js";

import type { ReactElement } from "react";

const containerRef = createRef<HTMLDivElement>();

function useOptionsProbe(props: {
  readonly activeOptionId: string | undefined;
  readonly scrollToOption?: (() => void) | undefined;
}): ReactElement {
  useActiveOptionScroll({
    containerRef,
    activeOptionId: props.activeOptionId,
    scrollToOption: props.scrollToOption,
  });
  return createElement(
    "div",
    { ref: containerRef },
    ["a", "b", "c"].map((id) => createElement("div", { id, key: id })),
  );
}

function renderOptions(activeOptionId: string | undefined): {
  readonly mark: (id: string | undefined, scrollToOption?: () => void) => void;
  readonly shown: readonly string[];
  readonly unmount: () => void;
} {
  const shown: string[] = [];
  const tree = DomTestController.renderWeb(createElement(useOptionsProbe, { activeOptionId }));
  const detach = InputModalityController.attach();
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value(this: HTMLElement, options: { readonly block?: string }) {
      shown.push(`${this.id}:${String(options.block)}`);
    },
  });
  return {
    mark: (id, scrollToOption): void => {
      tree.rerender(createElement(useOptionsProbe, { activeOptionId: id, scrollToOption }));
    },
    shown,
    unmount: (): void => {
      Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
      detach();
      tree.unmount();
    },
  };
}

await describe("useActiveOptionScroll", async () => {
  await it("shows the marked option when the list opens and as the keyboard moves on", () => {
    const options = renderOptions(undefined);
    try {
      // The list was opened with the mouse, at an option further down.
      InputModalityController.resetForTests("pointer");
      options.mark("b");
      assert.deepEqual(options.shown, ["b:nearest"]);

      DomTestController.dispatchKey(document.body, "ArrowDown");
      options.mark("c");
      options.mark("c");
      assert.deepEqual(options.shown, ["b:nearest", "c:nearest"]);
    } finally {
      options.unmount();
    }
  });

  await it("leaves the list alone while the mouse marks options", () => {
    const options = renderOptions("a");
    try {
      InputModalityController.resetForTests("pointer");
      options.mark("b");
      options.mark("c");
      assert.deepEqual(options.shown, []);
    } finally {
      options.unmount();
    }
  });

  await it("asks a long list to scroll to an option that is not rendered", () => {
    const options = renderOptions(undefined);
    try {
      let requests = 0;
      options.mark("option-400", () => {
        requests += 1;
      });
      assert.equal(requests, 1);
      assert.deepEqual(options.shown, []);
    } finally {
      options.unmount();
    }
  });
});
