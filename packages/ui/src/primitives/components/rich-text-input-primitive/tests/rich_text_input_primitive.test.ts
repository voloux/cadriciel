import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { RichTextEngineController } from "@voloux/ui/core";

import {
  RichTextInputPrimitive,
  RichTextInputPrimitiveController,
  RichTextInputStyleResolver,
  richTextInputMode,
} from "../../../../../dist/primitives/components/rich-text-input-primitive/index.web.js";

import type { RichTextInputTheme } from "../../../../../dist/primitives/components/rich-text-input-primitive/index.web.js";

const TEST_THEME: RichTextInputTheme = {
  fontFamily: "Inter, sans-serif",
  headingFontFamily: "Inter, sans-serif",
  monoFontFamily: "monospace",
  fontSize: 15,
  lineHeight: 22,
  headingSizes: [28, 22, 18],
  headingWeight: 700,
  boldWeight: 700,
  textColor: "#111111",
  mutedColor: "#666666",
  placeholderColor: "#888888",
  linkColor: "#2563EB",
  markerColor: "#555555",
  syntaxColor: "#777777",
  codeBackground: "#F3F4F6",
  codeColor: "#111827",
  codeBlockBackground: "#F9FAFB",
  codeBlockBorder: "#E5E7EB",
  quoteBorderColor: "#D1D5DB",
  quoteColor: "#4B5563",
  dividerColor: "#E5E7EB",
  checkboxBorderColor: "#9CA3AF",
  checkboxCheckedBackground: "#2563EB",
  checkboxCheckColor: "#FFFFFF",
  radius: 8,
  blockSpacing: 8,
  listIndent: 20,
  padding: 12,
};

await describe("RichTextInputPrimitive", async () => {
  await it("renders contentEditable textbox, placeholder, blocks, and readOnly/disabled ARIA states", () => {
    const emptyEngine = new RichTextEngineController({ mode: "document", value: "" });
    const emptyTree = DomTestController.renderWeb(
      createElement(RichTextInputPrimitive, {
        controller: emptyEngine,
        theme: TEST_THEME,
        placeholder: "Write something...",
        ariaLabel: "Notes",
        ariaRequired: true,
        testId: "rt-empty",
      }),
    );

    try {
      const root = emptyTree.getByTestId("rt-empty");
      assert.equal(root.getAttribute("role"), "textbox");
      assert.equal(root.getAttribute("aria-multiline"), "true");
      assert.equal(root.getAttribute("aria-label"), "Notes");
      assert.equal(root.getAttribute("aria-required"), "true");
      assert.equal(root.getAttribute("contenteditable"), "true");
      assert.equal(emptyTree.query("[data-vx-placeholder]")?.textContent, "Write something...");
    } finally {
      emptyTree.unmount();
    }

    const docEngine = new RichTextEngineController({
      mode: "document",
      value: "# Heading\n\n- item one",
    });
    docEngine.syncOptions({ controlled: false, disabled: false, readOnly: true });
    const docTree = DomTestController.renderWeb(
      createElement(RichTextInputPrimitive, {
        controller: docEngine,
        theme: TEST_THEME,
        placeholder: "Hidden when populated",
        testId: "rt-doc",
      }),
    );

    try {
      const root = docTree.getByTestId("rt-doc");
      assert.equal(root.getAttribute("aria-readonly"), "true");
      assert.equal(root.getAttribute("contenteditable"), "false");
      assert.equal(docTree.query("[data-vx-placeholder]"), null);
      assert.notEqual(root.querySelector("h1"), null);
      assert.notEqual(root.querySelector("ul"), null);
    } finally {
      docTree.unmount();
    }
  });

  await it("keeps the size of its blocks where fields need larger text", () => {
    const root = RichTextInputStyleResolver.resolveRootTextSize({ fontSize: 15, padding: 4 });
    // Browsers decide by the size of the root whether they zoom into the editor.
    assert.deepEqual(root, {
      "--vx-rich-text-size": "15px",
      fontSize: "max(15px, var(--vx-field-text-min, 0px))",
      padding: 4,
    });
    assert.deepEqual(RichTextInputStyleResolver.resolveRootTextSize({ padding: 4 }), {
      padding: 4,
    });
    for (const type of ["paragraph", "quote", "bullet", "ordered", "task"] as const) {
      const { fontSize } = RichTextInputStyleResolver.blockStyle(type, 0, TEST_THEME, true);
      assert.equal(fontSize, "var(--vx-rich-text-size, inherit)", type);
    }
    // A size that depends on the container is not taken twice.
    const relative = RichTextInputStyleResolver.resolveRootTextSize({ fontSize: "1.2em" });
    assert.deepEqual(relative, { fontSize: "max(1.2em, var(--vx-field-text-min, 0px))" });
  });

  await it("exposes web mode and RichTextInputPrimitiveController key/caret/bullet helpers", () => {
    assert.equal(richTextInputMode, "document");
    assert.equal(RichTextInputPrimitiveController.bulletGlyph(0), "•");
    assert.equal(RichTextInputPrimitiveController.bulletGlyph(1), "◦");
    assert.equal(RichTextInputPrimitiveController.bulletGlyph(3), "•");

    assert.deepEqual(
      RichTextInputPrimitiveController.caretAfterChange("Hello", "Hello world", {
        start: 5,
        end: 5,
      }),
      { start: 11, end: 11 },
    );
    assert.deepEqual(
      RichTextInputPrimitiveController.caretAfterChange("Same", "Same", { start: 2, end: 4 }),
      { start: 2, end: 4 },
    );

    assert.deepEqual(
      RichTextInputPrimitiveController.toKeyEvent({
        key: "b",
        shiftKey: false,
        metaKey: true,
        ctrlKey: false,
        altKey: false,
      }),
      {
        key: "b",
        code: "",
        shiftKey: false,
        metaKey: true,
        ctrlKey: false,
        altKey: false,
        repeat: false,
      },
    );
  });
});
