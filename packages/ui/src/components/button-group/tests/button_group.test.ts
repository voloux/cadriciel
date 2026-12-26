import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement, Fragment } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { VolouxProvider } from "@voloux/ui/surface";
import { TokenCompilerController } from "@voloux/ui/tokens";

import {
  ButtonGroup,
  ButtonGroupController,
  ButtonGroupItemStyleResolver,
  ButtonGroupModel,
} from "../../../../dist/components/button-group/index.js";
import { Button } from "../../../../dist/components/button/index.js";

import type { VolouxConfig } from "@voloux/ui/config";

import type { ButtonGroupContextValue } from "../../../../dist/components/button-group/index.js";

const TEST_CONFIG: VolouxConfig = {
  version: "1.0",
  preset: "elevated",
  palette: { brand: "#2563EB", neutral: "#64748B" },
  typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
  geometry: { spacingUnit: 4, radiusBase: 10 },
};

function renderButtonStyles(
  orientation: "horizontal" | "vertical",
  shape: "rounded" | "pill" = "rounded",
): readonly CSSStyleDeclaration[] {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: { ...TEST_CONFIG, defaults: { button: { shape } } } },
      createElement(
        ButtonGroup,
        { emphasis: "outline", orientation, testId: "group" },
        createElement(Button, { key: "a", testId: "a" }, "A"),
        null,
        createElement(
          Fragment,
          { key: "rest" },
          createElement(Button, { key: "b", testId: "b" }, "B"),
          createElement(Button, { key: "c", testId: "c" }, "C"),
        ),
      ),
    ),
  );
  try {
    assert.notEqual(tree.getByTestId("group").style.overflow, "hidden");
    return ["a", "b", "c"].map((id) => {
      const surface = tree.getByTestId(id).querySelector<HTMLElement>("[data-vx-surface]");
      assert.ok(surface !== null);
      return surface.style;
    });
  } finally {
    tree.unmount();
  }
}

/** Corner radii in pixels: start-start, start-end, end-end, end-start. */
function readCorners(style: CSSStyleDeclaration | undefined): readonly number[] {
  return ["start-start", "start-end", "end-end", "end-start"].map((corner) => {
    const radius = Number.parseFloat(style?.getPropertyValue(`border-${corner}-radius`) ?? "");
    return Number.isNaN(radius) ? 0 : radius;
  });
}

function resolveSeparator(
  emphasis: "solid" | "outline" | "soft",
  width: number,
): ReturnType<typeof ButtonGroupItemStyleResolver.resolveSeparator> {
  const tokens = TokenCompilerController.compile(
    ConfigController.resolve({ ...TEST_CONFIG, surface: { border: { width } } }),
  );
  return ButtonGroupItemStyleResolver.resolveSeparator({
    tokens,
    schemeTokens: tokens.light,
    emphasis,
    tone: "neutral",
  });
}

/** Emphasis of the surface that casts the shadow of an attached group. */
function readGroupEmphasis(emphasis: "ghost" | "solid" | undefined): string | null {
  const tree = DomTestController.renderWeb(
    createElement(
      VolouxProvider,
      { config: TEST_CONFIG },
      createElement(
        ButtonGroup,
        { attached: true, testId: "group" },
        createElement(Button, { emphasis }, "A"),
        createElement(Button, { emphasis }, "B"),
      ),
    ),
  );
  try {
    return tree.getByTestId("group").getAttribute("data-vx-emphasis");
  } finally {
    tree.unmount();
  }
}

await describe("ButtonGroup", async () => {
  await it("propagates shared emphasis, tone, and attached radius via context", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" } },
        createElement(
          ButtonGroup,
          {
            ariaLabel: "Text alignment",
            attached: true,
            emphasis: "outline",
            tone: "neutral",
            testId: "align-group",
          },
          createElement(Button, { testId: "btn-left" }, "Left"),
          createElement(Button, { testId: "btn-right" }, "Right"),
        ),
      ),
    );

    try {
      const group = tree.getByTestId("align-group");
      assert.equal(group.getAttribute("role"), "group");
      assert.equal(group.getAttribute("aria-label"), "Text alignment");

      const leftBtn = tree.getByTestId("btn-left");
      assert.ok(leftBtn.innerHTML.includes('data-vx-emphasis="outline"'));
      assert.ok(leftBtn.innerHTML.includes('data-vx-radius="0"'));
    } finally {
      tree.unmount();
    }
  });

  await it("rounds only the outer corners, overlaps borders, and clips nothing", () => {
    const [start, middle, end] = renderButtonStyles("horizontal");
    assert.deepEqual(readCorners(start), [10, 0, 0, 10]);
    assert.deepEqual(readCorners(middle), [0, 0, 0, 0]);
    assert.deepEqual(readCorners(end), [0, 10, 10, 0]);

    const [top, , bottom] = renderButtonStyles("vertical");
    assert.deepEqual(readCorners(top), [10, 10, 0, 0]);
    assert.deepEqual(readCorners(bottom), [0, 0, 10, 10]);
  });

  await it("gives a stack of pill buttons the corners of one button", () => {
    const [top, middle, bottom] = renderButtonStyles("vertical", "pill");
    assert.deepEqual(readCorners(top), [20, 20, 0, 0]);
    assert.deepEqual(readCorners(middle), [0, 0, 0, 0]);
    assert.deepEqual(readCorners(bottom), [0, 0, 20, 20]);
  });

  await it("separates fills without a visible border and leaves spaced buttons alone", () => {
    const tokens = TokenCompilerController.compile(ConfigController.resolve(TEST_CONFIG));
    const resolve = (
      emphasis: "solid" | "outline" | "ghost",
      group: ButtonGroupContextValue | null,
    ): ReturnType<typeof ButtonGroupItemStyleResolver.resolve> =>
      ButtonGroupItemStyleResolver.resolve({
        group,
        tokens,
        schemeTokens: tokens.light,
        emphasis,
        tone: "brand",
        radius: 10,
        height: 40,
        isActive: false,
      });
    const last: ButtonGroupContextValue = {
      attached: true,
      orientation: "horizontal",
      position: "last",
    };

    assert.ok(resolve("solid", last).separatorStyle !== undefined);
    assert.equal(resolve("solid", { ...last, position: "first" }).separatorStyle, undefined);
    assert.equal(resolve("outline", last).separatorStyle, undefined);
    assert.equal(resolve("outline", last).containerStyle.marginInlineStart, -1);
    // The buttons share the width of a group that is wider than they are.
    assert.equal(resolve("solid", last).containerStyle.flexGrow, 1);
    assert.equal(resolve("ghost", last).separatorStyle, undefined);

    for (const group of [null, { ...last, attached: false }]) {
      const spaced = resolve("solid", group);
      assert.equal(spaced.isJoined, false);
      assert.equal(spaced.radius, 10);
      assert.deepEqual(spaced.containerStyle, {});
    }
  });

  await it("draws separators in the width of the brand's borders", () => {
    assert.equal(resolveSeparator("outline", 3).width, 3);
    assert.equal(resolveSeparator("outline", 3).opacity, 1);
    // Without a border of their own, filled buttons are told apart by a faint line.
    assert.equal(resolveSeparator("solid", 0).width, 1);
    assert.ok(resolveSeparator("solid", 0).opacity < 1);
    assert.notEqual(resolveSeparator("soft", 0).backgroundColor, "transparent");
  });

  await it("casts no shadow around buttons without a surface", () => {
    assert.equal(readGroupEmphasis("ghost"), "ghost");
    assert.equal(readGroupEmphasis("solid"), "solid");
    assert.equal(readGroupEmphasis(undefined), "solid");
  });

  await it("supports vertical orientation in SSR", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "brutalist" } },
        createElement(
          ButtonGroup,
          { orientation: "vertical", attached: false },
          createElement(Button, {}, "Top"),
          createElement(Button, {}, "Bottom"),
        ),
      ),
    );
    assert.ok(html.includes('role="group"'));
    assert.ok(html.includes("Top"));
    assert.ok(html.includes("Bottom"));
  });

  await it("tracks hover, focus, disabled, and single active element via ButtonGroupModel and ButtonGroupController", () => {
    const model = new ButtonGroupModel(false);
    const controller = new ButtonGroupController(model);
    const elemA = { id: "a" };
    const elemB = { id: "b" };

    assert.equal(controller.resolveSurfaceState(), "rest");
    assert.equal(controller.isElevated(true), false);

    controller.handlePointerEnter();
    assert.equal(controller.resolveSurfaceState(), "hover");
    assert.equal(controller.isElevated(true), true);

    controller.handleFocus();
    assert.equal(controller.resolveSurfaceState(), "focus");

    controller.reportSelectedElement(elemA, true);
    assert.equal(controller.getState().activeElement, elemA);

    controller.reportSelectedElement(elemB, true);
    assert.equal(controller.getState().activeElement, null);

    controller.reportSelectedElement(elemA, false);
    assert.equal(controller.getState().activeElement, elemB);

    controller.syncDisabled(true);
    assert.equal(controller.resolveSurfaceState(), "disabled");
    assert.equal(controller.isElevated(true), false);
  });
});
