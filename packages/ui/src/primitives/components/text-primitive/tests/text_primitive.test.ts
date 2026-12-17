import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import { TextPrimitive } from "../../../../../dist/primitives/components/text-primitive/index.web.js";

await describe("TextPrimitive", async () => {
  await it("renders semantic tags, htmlFor, single-line truncation, inline block clamping, and selectable", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(
          TextPrimitive,
          { as: "label", htmlFor: "email-input", testId: "lbl" },
          "Email",
        ),
        createElement(
          TextPrimitive,
          { as: "h2", numberOfLines: 1, selectable: false, testId: "heading" },
          "Title",
        ),
        createElement(
          TextPrimitive,
          { numberOfLines: 1, testId: "inline-trunc" },
          "Truncated span",
        ),
      ),
    );

    try {
      const label = tree.getByTestId("lbl");
      assert.equal(label.tagName, "LABEL");
      assert.equal(label.getAttribute("for"), "email-input");

      const heading = tree.getByTestId("heading");
      assert.equal(heading.tagName, "H2");
      assert.equal(heading.style.whiteSpace, "nowrap");
      assert.equal(heading.style.textOverflow, "ellipsis");
      assert.equal(heading.style.userSelect, "none");

      const inlineTrunc = tree.getByTestId("inline-trunc");
      assert.equal(inlineTrunc.style.display, "inline-block");
      assert.equal(inlineTrunc.style.maxWidth, "100%");
    } finally {
      tree.unmount();
    }
  });

  await it("normalizes numeric lineHeight > 4 to px and sets WebkitBoxOrient for multiline truncation", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(
          TextPrimitive,
          { style: { lineHeight: 24 }, testId: "px-lh" },
          "Pixel line height",
        ),
        createElement(
          TextPrimitive,
          { style: { lineHeight: 1.5 }, testId: "unitless-lh" },
          "Unitless line height",
        ),
        createElement(
          TextPrimitive,
          { numberOfLines: 2, testId: "multiline-clamp" },
          "Multiline clamped text",
        ),
      ),
    );

    try {
      assert.equal(tree.getByTestId("px-lh").style.lineHeight, "24px");
      assert.equal(tree.getByTestId("unitless-lh").style.lineHeight, "1.5");
    } finally {
      tree.unmount();
    }

    const ssrHtml = DomTestController.renderSsr(
      createElement(
        TextPrimitive,
        { numberOfLines: 2, style: { lineHeight: 24 } },
        "Multiline clamped text",
      ),
    );
    assert.ok(ssrHtml.includes("line-height:24px"));
    assert.ok(ssrHtml.includes("-webkit-box-orient:vertical"));
    assert.ok(ssrHtml.includes("-webkit-line-clamp:2"));
  });
});
