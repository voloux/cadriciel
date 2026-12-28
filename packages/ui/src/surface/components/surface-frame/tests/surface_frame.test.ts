import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { VolouxProvider } from "@voloux/ui/surface";
import {
  ColorSpaceController,
  TokenCompilerController,
  TonalFillResolver,
} from "@voloux/ui/tokens";

import {
  SurfaceFrame,
  SurfaceFrameController,
} from "../../../../../dist/surface/components/surface-frame/index.web.js";
import { canDrawBoxShadow } from "../../../../../dist/surface/utils/can_draw_box_shadow.js";

await describe("SurfaceFrame", async () => {
  await it("strips undefined keys from extraStyle to preserve SurfaceFrame computed borders", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "outlined" }, scheme: "light" },
        createElement(
          SurfaceFrame,
          {
            tier: "raised",
            emphasis: "outline",
            tone: "brand",
            testID: "card-frame",
            style: { borderColor: undefined, borderWidth: undefined, paddingLeft: 12 },
          },
          "Card",
        ),
      ),
    );

    try {
      const el = tree.getByTestId("card-frame");
      assert.ok(el.style.borderColor.length > 0);
      assert.ok(el.style.borderWidth.length > 0);
      assert.equal(el.style.paddingLeft, "12px");
    } finally {
      tree.unmount();
    }
  });

  await it("publishes its color and matching fills for the shapes drawn on it", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "flat" }, scheme: "light" },
        createElement(
          SurfaceFrame,
          { testID: "outer", tier: "raised" },
          createElement(SurfaceFrame, { testID: "clear", emphasis: "ghost" }, "Clear"),
          createElement(SurfaceFrame, { testID: "leaf", emitContentVars: false }, "Leaf"),
          createElement(SurfaceFrame, { testID: "inner", fill: "#1e293b" }, "Inner"),
        ),
      ),
    );
    try {
      const read = (testId: string, name: string): string =>
        tree.getByTestId(testId).style.getPropertyValue(name);
      for (const testId of ["outer", "inner"]) {
        const backdrop = read(testId, "--vx-backdrop");
        assert.equal(
          backdrop,
          ColorSpaceController.compositeOver(
            tree.getByTestId(testId).style.backgroundColor,
            "#ffffff",
          ),
        );
        for (const name of ["--vx-fill-subtle", "--vx-fill-strong", "--vx-fill-brand-subtle"]) {
          assert.ok(
            TonalFillResolver.isVisibleOn(read(testId, name), backdrop),
            `${testId}: ${name} ${read(testId, name)} on ${backdrop}`,
          );
        }
      }
      // A see-through frame shows the card, and a leaf has no content that reads the variables.
      for (const testId of ["clear", "leaf"]) {
        assert.equal(read(testId, "--vx-backdrop"), "", testId);
        assert.equal(read(testId, "--vx-fill-subtle"), "", testId);
      }
    } finally {
      tree.unmount();
    }
  });

  await it("renders noiseOpacity overlay and respects suppressTransform on Web", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: { preset: "liquid-glass", motion: { durationScale: 1.5, reducedMotion: "fade" } },
          scheme: "dark",
        },
        createElement(
          SurfaceFrame,
          { tier: "raised", emphasis: "glass", state: "press", testID: "normal-press" },
          "Normal",
        ),
        createElement(
          SurfaceFrame,
          {
            tier: "raised",
            emphasis: "glass",
            state: "press",
            suppressTransform: true,
            testID: "suppressed-press",
          },
          "Suppressed",
        ),
        createElement(
          SurfaceFrame,
          {
            tier: "raised",
            emphasis: "solid",
            state: "press",
            suppressTransform: true,
            testID: "solid-press",
          },
          "Solid",
        ),
      ),
    );

    try {
      const normal = tree.getByTestId("normal-press");
      const suppressed = tree.getByTestId("suppressed-press");
      assert.ok(normal.style.transform.includes("scale("));
      assert.ok(
        normal.style.transition.includes(
          "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
        ),
      );
      assert.ok(
        normal.style.transition.includes(
          "backdrop-filter var(--vx-motion-duration-base) var(--vx-motion-ease-standard)",
        ),
      );
      assert.equal(suppressed.style.transform, "");
      assert.equal(suppressed.style.opacity, "");
      assert.equal(suppressed.style.transition.includes("transform "), false);
      // Glass fades itself, everything else fades with the box that moves it.
      const solid = tree.getByTestId("solid-press");
      assert.equal(suppressed.getAttribute("data-vx-glass"), "true");
      assert.ok(suppressed.style.transition.includes("opacity "));
      assert.equal(solid.getAttribute("data-vx-glass"), null);
      assert.equal(solid.style.transition.includes("opacity "), false);

      const noiseOverlay = normal.querySelector('[data-vx-noise="true"]');
      assert.ok(noiseOverlay !== null);
    } finally {
      tree.unmount();
    }
  });

  await it("supports pointer-reactive spotlight, 3D micro-tilt, and hover sheen on SurfaceFrame", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: { preset: "liquid-glass", interaction: { hover: { magnetism: 0.8 } } },
          scheme: "dark",
        },
        createElement(
          SurfaceFrame,
          {
            tier: "raised",
            emphasis: "glass",
            state: "hover",
            tilt: true,
            sheen: true,
            testID: "glass-interactive",
          },
          "Glass",
        ),
        createElement(
          SurfaceFrame,
          { tier: "raised", emphasis: "ghost", state: "rest", sheen: true, testID: "ghost-rest" },
          "Ghost",
        ),
      ),
    );

    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;
    try {
      globalThis.requestAnimationFrame = (cb: (timestamp: number) => void): number => {
        cb(0);
        return 1;
      };
      globalThis.cancelAnimationFrame = (): void => {
        // no-op
      };
      const glass = tree.getByTestId("glass-interactive");
      const ghost = tree.getByTestId("ghost-rest");

      const spotlight = glass.querySelector('[data-vx-spotlight="true"]');
      assert.ok(spotlight !== null);
      assert.equal(ghost.querySelector('[data-vx-spotlight="true"]'), null);

      const sheen = glass.querySelector('[data-vx-sheen="true"]');
      assert.ok(sheen !== null);
      assert.equal(ghost.querySelector('[data-vx-sheen="true"]'), null);
      assert.ok(sheen instanceof HTMLElement && sheen.style.animation.includes("vx-glint 650ms"));

      assert.ok(
        glass.style.transform.includes(
          "perspective(800px) rotateX(var(--vx-rx, 0deg)) rotateY(var(--vx-ry, 0deg))",
        ),
      );

      glass.getBoundingClientRect = (): DOMRect => ({
        left: 0,
        top: 0,
        width: 200,
        height: 100,
        right: 200,
        bottom: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      });

      act(() => {
        glass.dispatchEvent(
          new MouseEvent("pointermove", {
            bubbles: true,
            cancelable: true,
            clientX: 150,
            clientY: 25,
          }),
        );
      });

      assert.equal(glass.dataset.vxTilting, "true");
      assert.equal(glass.style.getPropertyValue("--vx-px"), "75.0%");
      assert.equal(glass.style.getPropertyValue("--vx-py"), "25.0%");
      const rx = Number.parseFloat(glass.style.getPropertyValue("--vx-rx"));
      const ry = Number.parseFloat(glass.style.getPropertyValue("--vx-ry"));
      assert.ok(Math.abs(rx) > 0 && Math.abs(rx) <= 3.5);
      assert.ok(Math.abs(ry) > 0 && Math.abs(ry) <= 3.5);

      act(() => {
        glass.dispatchEvent(new MouseEvent("pointerout", { bubbles: true, cancelable: true }));
      });
      assert.equal(glass.dataset.vxTilting, undefined);
      assert.equal(glass.style.getPropertyValue("--vx-rx"), "0deg");
      assert.equal(glass.style.getPropertyValue("--vx-ry"), "0deg");
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      tree.unmount();
    }
  });

  await it("clips SurfaceFrame sheen inside an overflow:hidden overlay wrapper", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" }, scheme: "dark" },
        createElement(
          SurfaceFrame,
          { tier: "raised", emphasis: "glass", state: "hover", sheen: true, testID: "sheen-frame" },
          "Sheen",
        ),
      ),
    );
    try {
      const frame = tree.getByTestId("sheen-frame");
      const sheen = frame.querySelector('[data-vx-sheen="true"]');
      assert.ok(sheen !== null);
      const wrapper = sheen.parentElement;
      assert.ok(wrapper instanceof HTMLElement);
      assert.equal(wrapper.style.overflow, "hidden");
    } finally {
      tree.unmount();
    }
  });

  await it("gates spotlight overlay opacity on active pointer hover, disables on recessed, and drives --vx-angle via CSS var", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" }, scheme: "dark" },
        createElement(
          SurfaceFrame,
          { tier: "raised", emphasis: "glass", testID: "glass-card" },
          "Card",
        ),
        createElement(
          SurfaceFrame,
          { tier: "recessed", emphasis: "glass", testID: "glass-recessed" },
          "Recessed",
        ),
      ),
    );

    const originalRaf = globalThis.requestAnimationFrame;
    const originalCancelRaf = globalThis.cancelAnimationFrame;
    try {
      globalThis.requestAnimationFrame = (cb: (timestamp: number) => void): number => {
        cb(0);
        return 1;
      };
      globalThis.cancelAnimationFrame = (): void => {
        // no-op
      };

      const card = tree.getByTestId("glass-card");
      const recessed = tree.getByTestId("glass-recessed");
      assert.equal(recessed.querySelector('[data-vx-spotlight="true"]'), null);

      const spotlight = card.querySelector('[data-vx-spotlight="true"]');
      assert.ok(spotlight instanceof HTMLElement);
      assert.equal(spotlight.style.opacity, "0");
      assert.equal(spotlight.style.transition, "opacity 220ms ease");

      card.getBoundingClientRect = (): DOMRect => ({
        left: 0,
        top: 0,
        width: 200,
        height: 100,
        right: 200,
        bottom: 100,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      });

      act(() => {
        card.dispatchEvent(new MouseEvent("pointerover", { bubbles: true, cancelable: true }));
      });
      assert.equal(spotlight.style.opacity, "1");

      act(() => {
        card.dispatchEvent(
          new MouseEvent("pointermove", {
            bubbles: true,
            cancelable: true,
            clientX: 200,
            clientY: 50,
          }),
        );
      });
      assert.equal(card.style.getPropertyValue("--vx-angle"), "90deg");

      act(() => {
        card.dispatchEvent(new MouseEvent("pointerout", { bubbles: true, cancelable: true }));
      });
      assert.equal(spotlight.style.opacity, "0");
      assert.equal(card.style.getPropertyValue("--vx-angle"), "");
    } finally {
      globalThis.requestAnimationFrame = originalRaf;
      globalThis.cancelAnimationFrame = originalCancelRaf;
      tree.unmount();
    }
  });

  await it("supports semantic element tag, ARIA props, and native surface style helpers", () => {
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" }, scheme: "light" },
        createElement(
          SurfaceFrame,
          {
            as: "section",
            role: "region",
            ariaLabel: "Summary panel",
            ariaInvalid: true,
            testID: "semantic-frame",
          },
          "Body",
        ),
      ),
    );

    try {
      const frame = tree.getByTestId("semantic-frame");
      assert.equal(frame.tagName.toLowerCase(), "section");
      assert.equal(frame.getAttribute("role"), "region");
      assert.equal(frame.getAttribute("aria-label"), "Summary panel");
      assert.equal(frame.getAttribute("aria-invalid"), "true");
    } finally {
      tree.unmount();
    }

    const config = ConfigController.resolve({
      version: "1.0",
      preset: "liquid-glass",
      palette: { brand: "#2563EB", neutral: "#64748B" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 12 },
    });
    const tokens = TokenCompilerController.compile(config);
    const recipe = SurfaceFrameController.resolveRecipe(tokens, {
      tier: "raised",
      emphasis: "glass",
      tone: "brand",
      state: "focus",
      scheme: "dark",
    });

    const nativeStyle = SurfaceFrameController.buildNativeSurfaceStyle(
      recipe,
      config,
      tokens.dark,
      "dark",
      "brand",
      "glass",
      "focus",
      true,
      12,
      false,
      { cursor: "pointer", paddingInline: 8 },
      0.5,
    );
    assert.equal(nativeStyle.borderColor, tokens.dark.focusRing);
    assert.equal(nativeStyle.paddingHorizontal, 8);
    assert.equal(Object.hasOwn(nativeStyle, "cursor"), false);
  });

  await it("gives native surfaces all shadows of the web where React Native can draw them", () => {
    const config = ConfigController.resolve({ preset: "claymorphic" });
    const tokens = TokenCompilerController.compile(config);
    const build = (canDraw: boolean, state: "rest" | "focus", style?: { boxShadow: string }) =>
      SurfaceFrameController.buildNativeSurfaceStyle(
        SurfaceFrameController.resolveRecipe(tokens, {
          tier: "raised",
          emphasis: "soft",
          tone: "neutral",
          state,
          scheme: "light",
        }),
        config,
        tokens.light,
        "light",
        "neutral",
        "soft",
        state,
        false,
        undefined,
        false,
        style,
        0.5,
        undefined,
        undefined,
        canDraw,
      );
    const drawn = build(true, "rest");
    assert.match(String(drawn.boxShadow), /inset 0 2px 4px/u, "the highlight of clay");
    assert.equal(drawn.shadowOpacity, undefined, "not a second shadow");
    assert.equal(drawn.elevation, undefined);
    assert.equal(build(true, "rest", { boxShadow: "none" }).boxShadow, undefined);

    const focused = build(true, "focus");
    assert.equal(focused.borderWidth, drawn.borderWidth, "the content stays where it is");
    assert.notEqual(focused.boxShadow, drawn.boxShadow, "the focus ring is a shadow");
    const ring = String(build(true, "focus", { boxShadow: "none" }).boxShadow);
    assert.notEqual(ring, "undefined", "a given shadow never replaces the ring");
    assert.ok(String(focused.boxShadow).startsWith(ring));
    assert.equal(
      build(true, "focus", { boxShadow: "0 1px 2px red" }).boxShadow,
      `${ring}, 0 1px 2px red`,
    );

    const plain = build(false, "rest");
    assert.equal(plain.boxShadow, undefined);
    assert.ok(Number(plain.shadowOpacity) > 0);
  });

  await it("knows which React Native apps can draw box shadows", () => {
    assert.equal(canDrawBoxShadow({ OS: "ios" }), false, "the old architecture cannot");
    Reflect.set(globalThis, "nativeFabricUIManager", {});
    try {
      assert.equal(canDrawBoxShadow({ OS: "ios", Version: "18.2" }), true);
      assert.equal(canDrawBoxShadow({ OS: "android", Version: 28 }), true);
      assert.equal(canDrawBoxShadow({ OS: "android", Version: 27 }), false);
    } finally {
      Reflect.deleteProperty(globalThis, "nativeFabricUIManager");
    }
  });
});
