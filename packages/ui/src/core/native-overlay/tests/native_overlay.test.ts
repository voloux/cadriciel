import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, Fragment } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  NativeOverlayController,
  NativeOverlayModel,
  NativeOverlayOutlet,
} from "../../../../dist/core/index.js";

import type { ReactElement } from "react";

function drawApp(controller: NativeOverlayController, isDialogOpen: boolean): ReactElement {
  return createElement(
    Fragment,
    null,
    isDialogOpen
      ? createElement(
          "div",
          { "data-testid": "dialog" },
          createElement(NativeOverlayOutlet, { controller, isWindow: true }),
        )
      : null,
    createElement(
      "div",
      { "data-testid": "page" },
      createElement(NativeOverlayOutlet, { controller }),
    ),
  );
}

await describe("core/native-overlay", async () => {
  await it("draws overlays in the page, and in the topmost window while one is open", () => {
    const controller = new NativeOverlayController();
    const tree = DomTestController.renderWeb(drawApp(controller, false));
    try {
      assert.equal(tree.getByTestId("page").textContent, "");
      act(() => {
        controller.show("saved", () => "Saved. ");
        controller.show("offline", () => "Offline. ");
      });
      assert.equal(tree.getByTestId("page").textContent, "Saved. Offline. ");

      tree.rerender(drawApp(controller, true));
      assert.equal(tree.getByTestId("page").textContent, "");
      assert.equal(tree.getByTestId("dialog").textContent, "Saved. Offline. ");

      act(() => {
        controller.show("saved", () => "Saved twice. ");
        controller.hide("offline");
      });
      assert.equal(tree.getByTestId("dialog").textContent, "Saved twice. ");

      tree.rerender(drawApp(controller, false));
      assert.equal(tree.getByTestId("page").textContent, "Saved twice. ");
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the page below its windows, whichever comes first", () => {
    const model = new NativeOverlayModel();
    model.addHost("dialog", true);
    model.addHost("page", false);
    model.addHost("menu", true);
    assert.deepEqual(model.getState().hosts, ["page", "dialog", "menu"]);
    model.removeHost("menu");
    assert.deepEqual(model.getState().hosts, ["page", "dialog"]);
  });
});
