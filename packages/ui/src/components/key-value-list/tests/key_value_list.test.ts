import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  KeyValueList,
  KeyValueListController,
  KeyValueListModel,
  resolveKeyValueCopyText,
} from "../../../../dist/components/key-value-list/index.js";

const METADATA = [
  {
    key: "region",
    label: "Region",
    value: "us-east1",
    badge: "Primary",
    badgeTone: "brand" as const,
  },
  { key: "cluster", label: "Cluster ID", value: "cls-90210", copyable: true },
  {
    key: "owner",
    label: "Owner",
    value: createElement("a", { href: "#owner" }, "Platform team"),
    copyable: true,
  },
  {
    key: "status",
    label: "Status",
    value: "Healthy",
    badge: "Live",
    badgeTone: "success" as const,
  },
];

await describe("KeyValueList", async () => {
  await it("renders semantic dl/dt/dd structure with badges and copyable button", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "soft" } },
        createElement(KeyValueList, {
          items: METADATA,
          columns: 2,
          dividers: true,
          testId: "meta",
        }),
      ),
    );

    try {
      const root = tree.getByTestId("meta");
      assert.equal(root.tagName.toLowerCase(), "dl");

      const dt = tree.getByTestId("meta-dt-region");
      const dd = tree.getByTestId("meta-dd-region");
      assert.equal(dt.tagName.toLowerCase(), "dt");
      assert.equal(dd.tagName.toLowerCase(), "dd");
      assert.ok(dt.textContent.includes("Region"));
      assert.ok(dd.textContent.includes("us-east1"));
      assert.ok(dd.textContent.includes("Primary"));

      const copyBtn = tree.getByTestId("meta-copy-cluster");
      assert.equal(copyBtn.getAttribute("aria-label"), "Copy Cluster ID");
      assert.equal(tree.container.querySelector('[data-testid="meta-copy-region"]'), null);
      // A non-text value without copyValue has nothing to put on the clipboard.
      assert.equal(tree.container.querySelector('[data-testid="meta-copy-owner"]'), null);
    } finally {
      tree.unmount();
    }
  });

  await it("renders semantic markup in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(KeyValueList, { items: METADATA, columns: 3 }),
      ),
    );
    assert.ok(html.includes("<dl"));
    assert.ok(html.includes("<dt"));
    assert.ok(html.includes("<dd"));
    assert.ok(html.includes("cls-90210"));
  });

  await it("manages copy focus/hover and copy text resolution via KeyValueListModel and KeyValueListController", async () => {
    const model = new KeyValueListModel({ itemCount: 2, columns: 2, dividers: true });
    const controller = new KeyValueListController(model);
    const copiedEvents: Array<readonly [string, string]> = [];

    assert.equal(controller.getState().columns, 2);
    controller.handleCopyHoverIn("cluster");
    assert.equal(controller.getState().hoveredCopyKey, "cluster");
    controller.handleCopyHoverOut();
    assert.equal(controller.getState().hoveredCopyKey, null);

    controller.handleCopyFocus("cluster", true);
    assert.equal(controller.getState().focusedCopyKey, "cluster");
    controller.handleCopyBlur();
    assert.equal(controller.getState().focusedCopyKey, null);

    assert.equal(resolveKeyValueCopyText("cls-90210", undefined), "cls-90210");
    assert.equal(resolveKeyValueCopyText("ignored", "explicit"), "explicit");

    const ok = await controller.copyValue(
      "cluster",
      "cls-90210",
      async () => {
        await Promise.resolve();
        return true;
      },
      (key, value) => {
        copiedEvents.push([key, value]);
      },
    );
    assert.equal(ok, true);
    assert.deepEqual(copiedEvents, [["cluster", "cls-90210"]]);
  });
});
