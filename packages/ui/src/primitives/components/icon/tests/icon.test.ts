import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement, isValidElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { VolouxProvider } from "@voloux/ui/surface";

import { Box } from "../../../../../dist/primitives/components/box/index.web.js";
import {
  Icon,
  IconAdapterContext,
  IconRegistryController,
} from "../../../../../dist/primitives/components/icon/index.web.js";

import type { IconAdapter } from "../../../../../dist/primitives/components/icon/index.web.js";

/** Widths of icons with a named size, a number, and no size beside text of the given size. */
const widthsAt = (baseSize: number): ReadonlyArray<string | null> => {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { typography: { baseSize } } },
      createElement(Icon, { name: "alarm", size: "sm", testId: "named" }),
      createElement(Icon, { name: "alarm", size: 14, testId: "exact" }),
      createElement(Icon, { name: "alarm", testId: "default" }),
    ),
  );
  try {
    return ["named", "exact", "default"].map((testId) =>
      tree.getByTestId(testId).getAttribute("width"),
    );
  } finally {
    tree.unmount();
  }
};

await describe("Icon", async () => {
  await it("renders special converted Bootstrap Icons with accurate fillRule and fillOpacity", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        Box,
        null,
        createElement(Icon, { name: "align-bottom", testId: "bi-align-bottom" }),
        createElement(Icon, { name: "align-top", testId: "bi-align-top" }),
        createElement(Icon, { name: "circle-fill", testId: "bi-circle-fill" }),
        createElement(Icon, { name: "dice-1", testId: "bi-dice-1" }),
        createElement(Icon, { name: "opencollective", testId: "bi-opencollective" }),
        createElement(Icon, { name: "activity", testId: "bi-activity" }),
      ),
    );

    try {
      const alignBottomPaths = tree.getByTestId("bi-align-bottom").querySelectorAll("path");
      assert.equal(alignBottomPaths.length, 2);
      assert.equal(
        alignBottomPaths.item(0).getAttribute("d"),
        "M7 1h2a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1",
      );

      const alignTopPaths = tree.getByTestId("bi-align-top").querySelectorAll("path");
      assert.equal(alignTopPaths.length, 2);
      assert.equal(
        alignTopPaths.item(0).getAttribute("d"),
        "M7 3h2a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1",
      );

      const circleFillPaths = tree.getByTestId("bi-circle-fill").querySelectorAll("path");
      assert.equal(circleFillPaths.length, 1);
      assert.equal(circleFillPaths.item(0).getAttribute("d"), "M16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0");

      const dice1Paths = tree.getByTestId("bi-dice-1").querySelectorAll("path");
      assert.equal(dice1Paths.length, 2);
      assert.equal(
        dice1Paths.item(0).getAttribute("d"),
        "M9.5 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0",
      );

      const ocPaths = tree.getByTestId("bi-opencollective").querySelectorAll("path");
      assert.equal(ocPaths.length, 2);
      assert.equal(ocPaths.item(0).getAttribute("fill-opacity"), "0.4");
      assert.equal(ocPaths.item(1).getAttribute("fill-opacity"), null);

      const activityPaths = tree.getByTestId("bi-activity").querySelectorAll("path");
      assert.equal(activityPaths.length, 1);
      assert.equal(activityPaths.item(0).getAttribute("fill-rule"), "evenodd");
    } finally {
      tree.unmount();
    }
  });

  await it("draws an empty picture for a name that is not in the icon set", () => {
    // Stored data knows no types.
    const icon: unknown = Reflect.apply(createElement, undefined, [
      Icon,
      { name: "no-such-icon", size: 18, testId: "unknown" },
    ]);
    assert.ok(isValidElement(icon));
    const tree = DomTestController.renderWeb(icon);
    try {
      const picture = tree.getByTestId("unknown");
      assert.equal(picture.getAttribute("width"), "18");
      assert.equal(picture.childElementCount, 0);
    } finally {
      tree.unmount();
    }
    assert.deepEqual(IconRegistryController.resolvePaths("constructor"), []);
    assert.ok(IconRegistryController.resolvePaths("alarm").length > 0);
  });

  await it("lets named sizes follow the text of the brand and keeps numbers in pixels", () => {
    assert.deepEqual(widthsAt(16), ["14", "14", "20"]);
    assert.deepEqual(widthsAt(22), ["20", "14", "20"]);
    assert.deepEqual(widthsAt(12), ["10", "14", "20"]);
  });

  await it("renders sizes, tones, transforms, RTL mirroring, spin, accessibility, and IconAdapterContext", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { layout: { direction: "rtl" } } },
        createElement(Icon, { name: "alarm", size: "xs", testId: "ic-xs" }),
        createElement(Icon, { name: "alarm", size: "sm", testId: "ic-sm" }),
        createElement(Icon, { name: "alarm", size: "md", testId: "ic-md" }),
        createElement(Icon, { name: "alarm", size: "lg", testId: "ic-lg" }),
        createElement(Icon, { name: "alarm", size: "xl", testId: "ic-xl" }),
        createElement(Icon, { name: "alarm", size: 32, color: "#123456", testId: "ic-num" }),
        createElement(Icon, { name: "heart-fill", tone: "danger", testId: "ic-tone-danger" }),
        createElement(Icon, { name: "heart-fill", tone: "neutral", testId: "ic-tone-neutral" }),
        createElement(Icon, {
          name: "arrow-right",
          rotate: 90,
          flip: "vertical",
          mirrorInRtl: true,
          testId: "ic-transform",
        }),
        createElement(Icon, {
          name: "arrow-clockwise",
          spin: true,
          ariaLabel: "Loading",
          testId: "ic-spin",
        }),
      ),
    );

    try {
      const xs = tree.getByTestId("ic-xs");
      assert.equal(xs.tagName.toLowerCase(), "svg");
      assert.equal(xs.getAttribute("viewBox"), "0 0 16 16");
      assert.equal(xs.getAttribute("data-vx-icon"), "alarm");
      assert.equal(xs.getAttribute("data-vx-icon-set"), "bootstrap");
      assert.equal(xs.getAttribute("aria-hidden"), "true");
      assert.equal(xs.getAttribute("focusable"), "false");
      assert.equal(xs.getAttribute("width"), "12");
      assert.equal(xs.getAttribute("height"), "12");
      assert.equal(tree.getByTestId("ic-sm").getAttribute("width"), "14");
      assert.equal(tree.getByTestId("ic-md").getAttribute("width"), "16");
      assert.equal(tree.getByTestId("ic-lg").getAttribute("width"), "20");
      assert.equal(tree.getByTestId("ic-xl").getAttribute("width"), "24");

      const num = tree.getByTestId("ic-num");
      assert.equal(num.getAttribute("width"), "32");
      assert.equal(num.getAttribute("fill"), "#123456");

      const dangerFill = tree.getByTestId("ic-tone-danger").getAttribute("fill");
      const neutralFill = tree.getByTestId("ic-tone-neutral").getAttribute("fill");
      assert.ok(dangerFill !== null && dangerFill !== "currentColor");
      assert.ok(neutralFill !== null && neutralFill !== "currentColor");
      assert.notEqual(dangerFill, neutralFill);

      const transformed = tree.getByTestId("ic-transform");
      assert.equal(transformed.style.transform, "rotate(90deg) scale(-1, -1)");

      const spinning = tree.getByTestId("ic-spin");
      assert.equal(spinning.getAttribute("role"), "img");
      assert.equal(spinning.getAttribute("aria-label"), "Loading");
      assert.equal(spinning.getAttribute("aria-hidden"), null);
      assert.equal(spinning.style.animation, "vx-spin 1s linear infinite");
    } finally {
      tree.unmount();
    }

    const reducedTree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { motion: { reducedMotion: "instant" } } },
        createElement(Icon, { name: "arrow-clockwise", spin: true, testId: "ic-reduced-spin" }),
      ),
    );
    try {
      assert.equal(reducedTree.getByTestId("ic-reduced-spin").style.animation, "");
    } finally {
      reducedTree.unmount();
    }

    const customAdapter: IconAdapter = {
      renderIcon: ({ name, size, color, testId }) =>
        createElement(
          "span",
          {
            "data-testid": testId,
            "data-icon-name": name,
            "data-icon-size": String(size),
            "data-icon-color": color,
          },
          name,
        ),
    };

    const adaptedTree = DomTestController.renderWeb(
      createElement(
        IconAdapterContext,
        { value: customAdapter },
        createElement(Icon, {
          name: "rocket-takeoff",
          size: "lg",
          color: "#ff0000",
          testId: "ic-adapted",
        }),
      ),
    );
    try {
      const adapted = adaptedTree.getByTestId("ic-adapted");
      assert.equal(adapted.tagName, "SPAN");
      assert.equal(adapted.getAttribute("data-icon-name"), "rocket-takeoff");
      assert.equal(adapted.getAttribute("data-icon-size"), "20");
      assert.equal(adapted.getAttribute("data-icon-color"), "#ff0000");
    } finally {
      adaptedTree.unmount();
    }
  });
});
