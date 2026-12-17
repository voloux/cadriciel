import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "../dist/index.js";

await describe("@voloux/test-utils DomTestController", async () => {
  await it("mounts and unmounts a standard web DOM tree", () => {
    const tree = DomTestController.renderWeb(
      createElement("button", { type: "button", "data-testid": "btn" }, "Click"),
    );
    try {
      const btn = tree.getByTestId("btn");
      assert.equal(btn.textContent, "Click");
    } finally {
      tree.unmount();
    }
  });

  await it("mounts an Electron renderer environment with Electron UA and preload bridge", () => {
    const openedUrls: string[] = [];
    const tree = DomTestController.renderElectron(
      createElement("div", { "data-testid": "desktop" }, "Electron"),
      {
        electronBridge: {
          platform: "darwin",
          openExternal: (url: string): void => {
            openedUrls.push(url);
          },
        },
      },
    );
    try {
      assert.ok(globalThis.navigator.userAgent.includes("Electron/"));
      assert.equal(tree.getByTestId("desktop").textContent, "Electron");
      const bridge: unknown = Reflect.get(globalThis, "__VOLOUX_ELECTRON_BRIDGE__");
      assert.ok(typeof bridge === "object" && bridge !== null);
      assert.equal(openedUrls.length, 0);
    } finally {
      tree.unmount();
    }
  });

  await it("renders static SSR markup", () => {
    const html = DomTestController.renderSsr(createElement("span", null, "SSR"));
    assert.equal(html, "<span>SSR</span>");
  });
});
