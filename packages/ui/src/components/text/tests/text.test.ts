import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import {
  Text,
  TextController,
  TextModel,
  TextStyleResolver,
} from "../../../../dist/components/text/index.js";

await describe("Text", async () => {
  await it("renders semantic variants and tones", () => {
    const tree = DomTestController.renderWeb(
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

  await it("maps variants to font roles, rounds weights to the nearest step, and can opt out of tabular numerals", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            typographyScale: { roles: { body: "serif", ui: "mono" }, weights: { regular: 420 } },
          },
          scheme: "light",
        },
        createElement(Text, { testId: "role-body" }, "Body"),
        createElement(Text, { testId: "role-caption", variant: "caption" }, "Caption"),
        createElement(Text, { testId: "role-label", variant: "label" }, "Label"),
        createElement(Text, { testId: "role-overline", variant: "overline" }, "Overline"),
        createElement(Text, { testId: "plain-nums", tabularNumerals: false }, "123"),
      ),
    );

    try {
      const body = tree.getByTestId("role-body");
      const label = tree.getByTestId("role-label");
      assert.equal(tree.getByTestId("role-caption").style.fontFamily, body.style.fontFamily);
      assert.equal(tree.getByTestId("role-overline").style.fontFamily, label.style.fontFamily);
      assert.notEqual(label.style.fontFamily, body.style.fontFamily);

      assert.equal(body.style.fontWeight, "400");
      assert.equal(body.style.fontVariantNumeric, "tabular-nums");
      assert.equal(tree.getByTestId("plain-nums").style.fontVariantNumeric, "normal");
    } finally {
      tree.unmount();
    }
  });

  await it("supports expandable truncation toggle", () => {
    const tree = DomTestController.renderWeb(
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
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { scheme: "light" },
        createElement(Text, { variant: "caption", muted: true }, "SSR Caption"),
      ),
    );
    assert.ok(html.includes("SSR Caption"));
  });

  await it("toggles expanded truncation via TextModel and TextController", () => {
    const model = new TextModel({
      variant: "body",
      numberOfLines: 2,
      expandable: true,
      systemReducedMotion: false,
      configReducedMotion: "system",
      durationScale: 1,
    });
    const controller = new TextController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().tag, "p");
    assert.equal(controller.getState().canExpand, true);
    assert.equal(controller.getState().effectiveLines, 2);

    controller.toggleExpanded();
    assert.equal(controller.getState().expanded, true);
    assert.equal(controller.getState().effectiveLines, undefined);
    assert.equal(typeof TextStyleResolver.resolve, "function");
  });
});
