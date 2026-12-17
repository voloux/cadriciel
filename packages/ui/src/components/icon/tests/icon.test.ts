import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Icon, IconController, IconModel } from "../../../../dist/components/icon/index.js";

await describe("Icon", async () => {
  await it("renders Bootstrap Icons inside VolouxProvider with size presets and default decorative accessibility", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          "div",
          null,
          createElement(Icon, { name: "star-fill", testId: "default-icon" }),
          createElement(Icon, { name: "star-fill", size: "xs", testId: "xs-icon" }),
          createElement(Icon, { name: "star-fill", size: "sm", testId: "sm-icon" }),
          createElement(Icon, { name: "star-fill", size: "md", testId: "md-icon" }),
          createElement(Icon, { name: "star-fill", size: "lg", testId: "lg-icon" }),
          createElement(Icon, { name: "star-fill", size: "xl", testId: "xl-icon" }),
          createElement(Icon, { name: "star-fill", size: 28, testId: "num-icon" }),
        ),
      ),
    );

    try {
      const def = view.getByTestId("default-icon");
      assert.equal(def.tagName.toLowerCase(), "svg");
      assert.equal(def.getAttribute("data-vx-icon"), "star-fill");
      assert.equal(def.getAttribute("data-vx-icon-set"), "bootstrap");
      assert.equal(def.getAttribute("aria-hidden"), "true");
      assert.equal(def.getAttribute("role"), null);
      assert.equal(def.getAttribute("width"), "20");
      assert.equal(def.getAttribute("height"), "20");

      assert.equal(view.getByTestId("xs-icon").getAttribute("width"), "12");
      assert.equal(view.getByTestId("sm-icon").getAttribute("width"), "14");
      assert.equal(view.getByTestId("md-icon").getAttribute("width"), "16");
      assert.equal(view.getByTestId("lg-icon").getAttribute("width"), "20");
      assert.equal(view.getByTestId("xl-icon").getAttribute("width"), "24");
      assert.equal(view.getByTestId("num-icon").getAttribute("width"), "28");
    } finally {
      view.unmount();
    }
  });

  await it("resolves semantic tones and explicit color overrides from VolouxProvider", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(
          "div",
          null,
          createElement(Icon, { name: "check-circle", tone: "success", testId: "tone-success" }),
          createElement(Icon, { name: "info-circle", tone: "neutral", testId: "tone-neutral" }),
          createElement(Icon, {
            name: "heart-fill",
            tone: "danger",
            color: "#ff0055",
            testId: "color-override",
          }),
        ),
      ),
    );

    try {
      const successFill = view.getByTestId("tone-success").getAttribute("fill");
      const neutralFill = view.getByTestId("tone-neutral").getAttribute("fill");
      assert.ok(successFill !== null && successFill !== "currentColor" && successFill.length > 0);
      assert.ok(neutralFill !== null && neutralFill !== "currentColor" && neutralFill.length > 0);
      assert.notEqual(successFill, neutralFill);
      assert.equal(view.getByTestId("color-override").getAttribute("fill"), "#ff0055");
    } finally {
      view.unmount();
    }
  });

  await it("applies rotation, flip, spin, and RTL mirroring transforms", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { layout: { direction: "rtl" } } },
        createElement(
          "div",
          null,
          createElement(Icon, {
            name: "arrow-right",
            rotate: 90,
            flip: "vertical",
            testId: "transform-icon",
          }),
          createElement(Icon, { name: "arrow-right", mirrorInRtl: true, testId: "rtl-icon" }),
          createElement(Icon, { name: "arrow-clockwise", spin: true, testId: "spin-icon" }),
        ),
      ),
    );

    try {
      const transformed = view.getByTestId("transform-icon");
      assert.equal(transformed.style.transform, "rotate(90deg) scaleY(-1)");

      const rtlIcon = view.getByTestId("rtl-icon");
      assert.equal(rtlIcon.style.transform, "scaleX(-1)");

      const spinIcon = view.getByTestId("spin-icon");
      assert.ok(spinIcon.style.animation.includes("vx-spin"));
    } finally {
      view.unmount();
    }
  });

  await it("switches to role=img with aria-label when ariaLabel is provided", () => {
    const view = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        null,
        createElement(Icon, {
          name: "bell-fill",
          ariaLabel: "Notifications",
          testId: "labeled-icon",
        }),
      ),
    );

    try {
      const el = view.getByTestId("labeled-icon");
      assert.equal(el.getAttribute("role"), "img");
      assert.equal(el.getAttribute("aria-label"), "Notifications");
      assert.equal(el.getAttribute("aria-hidden"), null);
    } finally {
      view.unmount();
    }
  });

  await it("renders special converted icons such as heart-fill and opencollective via SSR", () => {
    const heartHtml = DomTestController.renderSsr(
      createElement(VolouxProvider, null, createElement(Icon, { name: "heart-fill" })),
    );
    assert.ok(heartHtml.includes('data-vx-icon="heart-fill"'));
    assert.ok(heartHtml.includes('data-vx-icon-set="bootstrap"'));
    assert.ok(heartHtml.includes('fill-rule="evenodd"'));

    const openCollectiveHtml = DomTestController.renderSsr(
      createElement(VolouxProvider, null, createElement(Icon, { name: "opencollective" })),
    );
    assert.ok(openCollectiveHtml.includes('data-vx-icon="opencollective"'));
    assert.ok(openCollectiveHtml.includes('fill-opacity="0.4"'));
  });

  await it("tracks decorative state via IconModel and IconController", () => {
    const model = new IconModel({ name: "star-fill" });
    const controller = new IconController(model);

    assert.equal(controller.getState().ready, true);
    assert.equal(controller.getState().isDecorative, true);

    controller.syncOptions({ name: "bell-fill", ariaLabel: "Alerts" });
    assert.equal(controller.getState().name, "bell-fill");
    assert.equal(controller.getState().isDecorative, false);
  });
});
