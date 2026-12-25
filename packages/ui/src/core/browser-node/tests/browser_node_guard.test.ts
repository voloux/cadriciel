import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { DomTestController } from "@voloux/test-utils";

import { BrowserNodeGuard } from "../../../../dist/core/index.js";

/** Views of React Native since 0.82: instances of a global `HTMLElement` without a window. */
class NativeElement {
  readonly nodeType = 1;
  readonly ownerDocument = { nodeType: 9, ownerDocument: null };
}

const CHECKS = [
  BrowserNodeGuard.isNode,
  BrowserNodeGuard.isElement,
  BrowserNodeGuard.isHtmlElement,
  BrowserNodeGuard.isDocument,
];

function answersOf(value: unknown): readonly boolean[] {
  return CHECKS.map((check) => check(value));
}

await describe("core/browser-node BrowserNodeGuard", async () => {
  await it("recognizes the nodes of a browser", () => {
    const env = DomTestController.createDomEnv();
    try {
      const icon = env.document.createElementNS("http://www.w3.org/2000/svg", "svg");
      assert.deepEqual(answersOf(env.document.createElement("div")), [true, true, true, false]);
      assert.deepEqual(answersOf(icon), [true, true, false, false]);
      assert.deepEqual(answersOf(env.document.createTextNode("Hi")), [true, false, false, false]);
      assert.deepEqual(answersOf(env.document), [true, false, false, true]);
    } finally {
      env.dispose();
    }
  });

  await it("tells views of React Native and other values apart from them", () => {
    const names = ["Node", "Element", "HTMLElement", "Document"];
    const before = names.map((name) => Object.getOwnPropertyDescriptor(globalThis, name));
    for (const name of names) {
      Object.defineProperty(globalThis, name, { configurable: true, value: NativeElement });
    }
    try {
      const view = new NativeElement();
      for (const value of [view, view.ownerDocument, { measure: null }, null, undefined, "div"]) {
        assert.deepEqual(answersOf(value), [false, false, false, false]);
      }
    } finally {
      for (const [index, name] of names.entries()) {
        const descriptor = before[index];
        if (descriptor === undefined) {
          Reflect.deleteProperty(globalThis, name);
        } else {
          Object.defineProperty(globalThis, name, descriptor);
        }
      }
    }
  });
});
