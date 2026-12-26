import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { NoJitterLabel } from "../../../../../dist/shared/components/no-jitter-label/index.js";

await describe("NoJitterLabel", async () => {
  await it("renders an inline-grid with an aria-hidden bold ghost copy to prevent horizontal weight shift", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        "div",
        { "data-testid": "wrap" },
        createElement(NoJitterLabel, {
          label: "Overview",
          active: false,
          reserveWeight: 700,
          style: { fontWeight: 400 },
        }),
      ),
    );

    try {
      const wrap = tree.getByTestId("wrap");
      const ghost = wrap.querySelector('[aria-hidden="true"] > span');
      assert.ok(ghost instanceof HTMLElement);
      assert.equal(ghost.textContent, "Overview");
      assert.equal(ghost.style.fontWeight, "700");
      assert.equal(ghost.style.visibility, "hidden");

      const spans = wrap.querySelectorAll("span");
      const visible = [...spans].find(
        (el) => el !== ghost && el.textContent === "Overview" && el.children.length === 0,
      );
      assert.ok(visible instanceof HTMLElement);
      assert.equal(visible.style.fontWeight, "400");
    } finally {
      tree.unmount();
    }
  });

  await it("reserves the width of another text for labels that show a value", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        "div",
        { "data-testid": "wrap" },
        createElement(NoJitterLabel, {
          label: "5%",
          active: true,
          reserveLabel: "100%",
          reserveWeight: 600,
        }),
      ),
    );

    try {
      const wrap = tree.getByTestId("wrap");
      assert.equal(wrap.querySelector('[aria-hidden="true"]')?.textContent, "100%");
      assert.equal(wrap.querySelector("span > span:not([aria-hidden])")?.textContent, "5%");
    } finally {
      tree.unmount();
    }
  });

  await it("applies reserveWeight when active and skips the ghost copy when disabled or non-string", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        "div",
        null,
        createElement(
          "div",
          { "data-testid": "active-wrap" },
          createElement(NoJitterLabel, {
            label: "Billing",
            active: true,
            reserveWeight: 700,
            style: { fontWeight: 400 },
          }),
        ),
        createElement(
          "div",
          { "data-testid": "disabled-wrap" },
          createElement(NoJitterLabel, {
            label: "Settings",
            active: false,
            reserveWeight: 700,
            preventWeightShift: false,
          }),
        ),
        createElement(
          "div",
          { "data-testid": "node-wrap" },
          createElement(NoJitterLabel, {
            label: createElement("em", null, "Rich"),
            active: false,
            reserveWeight: 700,
          }),
        ),
      ),
    );

    try {
      const activeWrap = tree.getByTestId("active-wrap");
      const ghost = activeWrap.querySelector('[aria-hidden="true"]');
      const visible = [...activeWrap.querySelectorAll("span")].find(
        (el) => el !== ghost && el.textContent === "Billing" && el.children.length === 0,
      );
      assert.ok(visible instanceof HTMLElement);
      assert.equal(visible.style.fontWeight, "700");

      assert.equal(tree.getByTestId("disabled-wrap").querySelector('[aria-hidden="true"]'), null);
      assert.equal(tree.getByTestId("disabled-wrap").textContent, "Settings");
      assert.equal(tree.getByTestId("node-wrap").querySelector('[aria-hidden="true"]'), null);
      assert.ok(tree.getByTestId("node-wrap").querySelector("em") !== null);
    } finally {
      tree.unmount();
    }
  });
});
