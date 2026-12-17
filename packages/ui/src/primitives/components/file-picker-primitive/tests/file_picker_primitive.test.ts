import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { FilePickerPrimitive } from "../../../../../dist/primitives/components/file-picker-primitive/index.web.js";

await describe("FilePickerPrimitive", async () => {
  await it("renders hidden file input with accept and multiple attributes", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        FilePickerPrimitive,
        { accept: "image/*", multiple: true, testId: "picker-el" },
        "Drop files",
      ),
    );

    try {
      const picker = tree.getByTestId("picker-el");
      const input = picker.querySelector('input[type="file"]');
      assert.ok(input !== null);
      assert.equal(input.getAttribute("accept"), "image/*");
      assert.equal(input.hasAttribute("multiple"), true);
    } finally {
      tree.unmount();
    }
  });

  await it("keeps the drag state while the pointer moves between the zone's children", () => {
    const dragStates: boolean[] = [];
    const tree = DomTestController.renderWeb(
      createElement(
        FilePickerPrimitive,
        {
          testId: "drag-zone",
          onDragStateChange: (dragging: boolean) => {
            dragStates.push(dragging);
          },
        },
        createElement("span", { "data-testid": "drag-zone-label" }, "Drop files here"),
      ),
    );

    try {
      const zone = tree.getByTestId("drag-zone");
      const label = tree.getByTestId("drag-zone-label");

      act(() => {
        zone.dispatchEvent(new MouseEvent("dragover", { bubbles: true, cancelable: true }));
      });
      assert.deepEqual(dragStates, [true]);

      act(() => {
        zone.dispatchEvent(
          new MouseEvent("dragleave", { bubbles: true, cancelable: true, relatedTarget: label }),
        );
      });
      act(() => {
        label.dispatchEvent(
          new MouseEvent("dragleave", { bubbles: true, cancelable: true, relatedTarget: zone }),
        );
      });
      assert.deepEqual(dragStates, [true]);

      act(() => {
        zone.dispatchEvent(
          new MouseEvent("dragleave", {
            bubbles: true,
            cancelable: true,
            relatedTarget: document.body,
          }),
        );
      });
      assert.deepEqual(dragStates, [true, false]);
    } finally {
      tree.unmount();
    }
  });
});
