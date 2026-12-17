import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import {
  IconAdapterContext,
  IconDefaultsContext,
} from "../../../../../dist/primitives/components/icon/index.web.js";
import {
  StructuralIcon,
  structuralIconPaths,
} from "../../../../../dist/primitives/components/structural-icon/index.web.js";

import type { IconAdapter } from "../../../../../dist/primitives/components/icon/index.web.js";
import type { StructuralIconName } from "../../../../../dist/primitives/components/structural-icon/index.web.js";

const ALL_ICON_NAMES: readonly StructuralIconName[] = [
  "chevron-down",
  "chevron-up",
  "chevron-left",
  "chevron-right",
  "check",
  "minus",
  "close",
  "search",
  "eye",
  "eye-off",
  "copy",
  "info",
  "alert-triangle",
  "alert-circle",
  "check-circle",
  "calendar",
  "clock",
  "upload",
  "plus",
  "star",
  "grip",
  "more-horizontal",
  "external-link",
  "play",
  "pause",
  "volume",
  "mic",
  "send",
  "stop",
  "arrow-up",
  "refresh",
  "trash",
  "volume-off",
  "maximize",
  "minimize",
  "pipette",
  "file",
  "image",
  "bold",
  "italic",
  "code",
  "heading",
  "quote",
  "list",
  "undo",
  "redo",
  "fingerprint",
  "delete-left",
  "trending-up",
  "trending-down",
  "link",
  "image-off",
  "thumbs-up",
  "thumbs-down",
  "chevrons-up-down",
  "skip-back",
  "skip-forward",
];

await describe("StructuralIcon", async () => {
  await it("renders all 57 StructuralIcon paths and supports custom IconAdapter", () => {
    assert.equal(Object.keys(structuralIconPaths).length, 57);

    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        ...ALL_ICON_NAMES.map((iconName) =>
          createElement(StructuralIcon, {
            key: iconName,
            name: iconName,
            testId: `icon-${iconName}`,
          }),
        ),
      ),
    );

    try {
      for (const iconName of ALL_ICON_NAMES) {
        const el = tree.getByTestId(`icon-${iconName}`);
        assert.equal(el.tagName.toLowerCase(), "svg");
        assert.equal(el.getAttribute("data-vx-icon"), iconName);
        assert.equal(el.getAttribute("aria-hidden"), "true");
        const path = el.querySelector("path");
        assert.ok(path !== null);
        assert.equal(path.getAttribute("d"), structuralIconPaths[iconName]);
      }
    } finally {
      tree.unmount();
    }

    const customAdapter: IconAdapter = {
      renderIcon: ({ name, size, testId }) =>
        createElement(
          "span",
          { "data-testid": testId, "data-custom-icon": name, "data-size": String(size) },
          name,
        ),
    };

    const customTree = DomTestController.renderWeb(
      createElement(
        IconAdapterContext,
        { value: customAdapter },
        createElement(StructuralIcon, { name: "search", size: 24, testId: "adapted-icon" }),
      ),
    );

    try {
      const adapted = customTree.getByTestId("adapted-icon");
      assert.equal(adapted.tagName, "SPAN");
      assert.equal(adapted.getAttribute("data-custom-icon"), "search");
      assert.equal(adapted.getAttribute("data-size"), "24");
    } finally {
      customTree.unmount();
    }
  });

  await it("reads IconDefaultsContext with opticalWeightMatch and explicit prop overrides", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        IconDefaultsContext,
        { value: { defaultSize: 24, strokeWidth: 2, lineCap: "square", opticalWeightMatch: true } },
        createElement(StructuralIcon, { name: "check", testId: "icon-from-ctx" }),
        createElement(StructuralIcon, { name: "check", size: 36, testId: "icon-scaled" }),
        createElement(StructuralIcon, {
          name: "check",
          size: 32,
          strokeWidth: 2.5,
          testId: "icon-override",
        }),
      ),
    );

    try {
      const fromCtx = tree.getByTestId("icon-from-ctx");
      assert.equal(fromCtx.getAttribute("width"), "24");
      assert.equal(fromCtx.getAttribute("height"), "24");
      assert.equal(fromCtx.getAttribute("stroke-linecap"), "square");
      assert.equal(fromCtx.getAttribute("stroke-linejoin"), "miter");
      assert.equal(Number(fromCtx.getAttribute("stroke-width")), 2);

      const scaled = tree.getByTestId("icon-scaled");
      const scaledStroke = Number(scaled.getAttribute("stroke-width"));
      assert.ok(scaledStroke < 2 && scaledStroke >= 1);

      const override = tree.getByTestId("icon-override");
      assert.equal(override.getAttribute("width"), "32");
      assert.equal(override.getAttribute("stroke-width"), "2.5");
    } finally {
      tree.unmount();
    }
  });

  await it("merges partial IconDefaultsContext over VolouxProvider preset icons and forwards lineCap", () => {
    let capturedLineCap: "round" | "square" | undefined;
    const adapter: IconAdapter = {
      renderIcon: ({ name, lineCap, testId }) => {
        capturedLineCap = lineCap;
        return createElement("span", { "data-testid": testId, "data-linecap": lineCap }, name);
      },
    };

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { icons: { strokeWidth: 1.75, lineCap: "square", defaultSize: 20 } } },
        createElement(
          IconDefaultsContext,
          { value: { defaultSize: 24 } },
          createElement(StructuralIcon, { name: "check", testId: "merged-svg" }),
          createElement(
            IconAdapterContext,
            { value: adapter },
            createElement(StructuralIcon, { name: "check", testId: "merged-adapted" }),
          ),
        ),
      ),
    );

    try {
      const mergedSvg = tree.getByTestId("merged-svg");
      assert.equal(mergedSvg.getAttribute("width"), "24");
      assert.equal(mergedSvg.getAttribute("stroke-width"), "1.75");
      assert.equal(mergedSvg.getAttribute("stroke-linecap"), "square");

      const adapted = tree.getByTestId("merged-adapted");
      assert.equal(adapted.getAttribute("data-linecap"), "square");
      assert.equal(capturedLineCap, "square");
    } finally {
      tree.unmount();
    }
  });
});
