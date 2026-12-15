import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { renderSsr, renderWeb } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Text } from "../../../../dist/components/text/index.js";

await describe("Text", async () => {
  await it("renders semantic variants and tones", () => {
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(Text, { testId: "body-text", variant: "body", tone: "brand" }, "Body copy"),
        createElement(Text, { testId: "overline-text", variant: "overline" }, "Section"),
        createElement(Text, { testId: "label-text", variant: "label", htmlFor: "field-1" }, "Name"),
      ),
    );

    try {
      const body = tree.getByTestId("body-text");
      assert.equal(body.tagName, "P");
      assert.equal(body.textContent, "Body copy");

      const overline = tree.getByTestId("overline-text");
      assert.equal(overline.tagName, "SPAN");
      assert.equal(overline.style.textTransform, "uppercase");

      const label = tree.getByTestId("label-text");
      assert.equal(label.tagName, "LABEL");
      assert.equal(label.getAttribute("for"), "field-1");
    } finally {
      tree.unmount();
    }
  });

  await it("supports expandable truncation toggle", () => {
    const tree = renderWeb(
      createElement(
        VolouxProvider,
        { scheme: "dark" },
        createElement(
          Text,
          { testId: "expandable-text", numberOfLines: 2, expandable: true },
          "Long expandable paragraph text content.",
        ),
      ),
    );

    try {
      const toggle = tree.getByTestId("expandable-text-toggle");
      assert.equal(toggle.textContent, "Show more");
      assert.equal(toggle.getAttribute("aria-expanded"), "false");

      act(() => {
        toggle.click();
      });

      assert.equal(toggle.textContent, "Show less");
      assert.equal(toggle.getAttribute("aria-expanded"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("supports SSR rendering", () => {
    const html = renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(Text, { variant: "caption", muted: true }, "SSR Caption"),
      ),
    );
    assert.ok(html.includes("SSR Caption"));
  });
});
