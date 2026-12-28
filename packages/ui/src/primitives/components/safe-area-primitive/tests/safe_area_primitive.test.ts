import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import {
  SafeAreaPrimitive,
  SafeAreaPrimitiveController,
} from "../../../../../dist/primitives/components/safe-area-primitive/index.web.js";

await describe("SafeAreaPrimitive", async () => {
  await it("renders container with safe-area edge insets and resolves controller helpers", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        SafeAreaPrimitive,
        { testId: "safe-area", edges: ["top", "bottom"], style: { display: "flex" } },
        "Safe content",
      ),
    );

    try {
      const el = tree.getByTestId("safe-area");
      assert.equal(el.tagName, "DIV");
      assert.equal(el.textContent, "Safe content");
      assert.equal(el.style.display, "flex");
    } finally {
      tree.unmount();
    }

    const webStyle = SafeAreaPrimitiveController.resolveWebStyle(["top", "bottom"], undefined);
    assert.equal(webStyle.paddingTop, "env(safe-area-inset-top, 0px)");
    assert.equal(webStyle.paddingBottom, "env(safe-area-inset-bottom, 0px)");
    assert.equal(webStyle.paddingLeft, undefined);
    assert.equal(webStyle.paddingRight, undefined);
    assert.equal(SafeAreaPrimitiveController.includesTopEdge(["top", "bottom"]), true);
    assert.equal(SafeAreaPrimitiveController.includesTopEdge(["bottom"]), false);
  });

  await it("adds insets to the style's own padding instead of replacing it", () => {
    const sheet = SafeAreaPrimitiveController.resolveWebStyle(["left", "right", "bottom"], {
      paddingInline: 12,
      paddingBottom: 12,
    });
    assert.deepEqual(sheet, {
      paddingLeft: "calc(12px + env(safe-area-inset-left, 0px))",
      paddingRight: "calc(12px + env(safe-area-inset-right, 0px))",
      paddingBottom: "calc(12px + env(safe-area-inset-bottom, 0px))",
    });

    const bar = SafeAreaPrimitiveController.resolveWebStyle(["left"], {
      padding: "1rem",
      paddingInline: 8,
    });
    assert.deepEqual(bar, {
      paddingTop: "1rem",
      paddingRight: 8,
      paddingBottom: "1rem",
      paddingLeft: "calc(8px + env(safe-area-inset-left, 0px))",
    });

    const bottom = "env(safe-area-inset-bottom, 0px)";
    assert.deepEqual(
      SafeAreaPrimitiveController.resolveWebStyle(["bottom"], { padding: "8px 16px", gap: 4 }),
      {
        gap: 4,
        paddingTop: "8px",
        paddingRight: "16px",
        paddingBottom: `calc(8px + ${bottom})`,
        paddingLeft: "16px",
      },
    );
    const mirrored = SafeAreaPrimitiveController.resolveWebStyle(
      ["bottom"],
      { paddingInlineStart: 24, paddingBlockEnd: "calc(1px + 2px)" },
      "rtl",
    );
    assert.deepEqual(mirrored, {
      paddingRight: 24,
      paddingBottom: `calc(calc(1px + 2px) + ${bottom})`,
    });

    const electron = SafeAreaPrimitiveController.resolveElectronStyle(
      ["top"],
      { top: 28, right: 0, bottom: 0, left: 0 },
      { padding: 16 },
    );
    assert.equal(
      electron.paddingTop,
      "calc(16px + max(28px, env(titlebar-area-height, 0px), env(safe-area-inset-top, 0px)))",
    );
  });
});
