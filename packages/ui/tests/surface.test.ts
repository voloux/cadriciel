import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useContext } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController, validPresets } from "@voloux/ui/config";
import { MotionConfigContext } from "@voloux/ui/motion";
import { ColorSpaceController, TokenCompilerController } from "@voloux/ui/tokens";

import {
  InteractiveSurface,
  SurfaceFrame,
  SurfaceRecipeController,
  VolouxProvider,
  useBreakpoint,
  useVolouxConfig,
} from "../dist/surface/index.web.js";

import type { ReactElement } from "react";

import type { VolouxPreset } from "@voloux/ui/config";
import type { MotionConfigContextValue } from "@voloux/ui/motion";

import type { BreakpointState } from "../dist/surface/index.web.js";

function setViewportWidth(nextWidth: number): void {
  Object.defineProperty(globalThis.window, "innerWidth", {
    configurable: true,
    writable: true,
    value: nextWidth,
  });
  act(() => {
    globalThis.window.dispatchEvent(new Event("resize"));
  });
}

function buildTokensForPreset(
  preset: VolouxPreset,
): ReturnType<typeof TokenCompilerController.compile> {
  return TokenCompilerController.compile(
    ConfigController.resolve({
      version: "1.0",
      preset,
      palette: { brand: "#2563EB", neutral: "#64748B" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 12 },
    }),
  );
}

function extractFirstColorLuminance(boxShadow: string): number {
  const match = /rgba?\([^)]+\)|oklch\([^)]+\)|#[0-9a-fA-F]{3,8}/.exec(boxShadow);
  assert.ok(match !== null, `expected color in boxShadow: ${boxShadow}`);
  return ColorSpaceController.parseToOklch(match[0]).l;
}

await describe("@voloux/ui/surface", async () => {
  await it("resolves deterministic 4-layer surface recipes across all 8 presets, schemes, and reduced transparency", () => {
    for (const preset of validPresets) {
      const tokens = buildTokensForPreset(preset);
      for (const scheme of ["light", "dark"] as const) {
        for (const reducedTransparency of [false, true]) {
          const recipe = SurfaceRecipeController.resolve(tokens, {
            tier: "raised",
            emphasis: preset === "liquid-glass" ? "glass" : "soft",
            tone: "brand",
            state: "rest",
            scheme,
            reducedTransparency,
          });
          assert.ok(recipe.backgroundColor.length > 0);
          assert.ok(recipe.foregroundColor.length > 0);
          assert.ok(recipe.borderRadius >= 0);
          assert.ok(recipe.innerRadius >= 0);
          assert.ok(recipe.innerRadius <= recipe.borderRadius);

          if (reducedTransparency) {
            assert.equal(recipe.backdropBlur, 0);
            assert.equal(recipe.backdropSaturation, 1);
            assert.equal(recipe.specularGradient, null);
            assert.equal(recipe.fresnelRimGradient, null);
            assert.equal(recipe.noiseOpacity, 0);
          }
        }
      }
    }
  });

  await it("supports liquid-glass refraction, pointer-reactive specular angle, and reduced-transparency fallback", () => {
    const tokens = buildTokensForPreset("liquid-glass");
    const restGlass = SurfaceRecipeController.resolve(tokens, {
      tier: "floating",
      emphasis: "glass",
      tone: "brand",
      state: "rest",
      scheme: "dark",
      pointerAngle: 60,
      reducedTransparency: false,
    });
    assert.ok(restGlass.backdropBlur > 0);
    assert.ok(restGlass.backdropSaturation > 1);
    assert.ok(restGlass.specularGradient !== null);
    assert.ok(restGlass.specularGradient.includes("60deg"));
    assert.ok(restGlass.fresnelRimGradient !== null);

    const pressedGlass = SurfaceRecipeController.resolve(tokens, {
      tier: "floating",
      emphasis: "glass",
      tone: "brand",
      state: "press",
      scheme: "dark",
      pointerAngle: 60,
      reducedTransparency: false,
    });
    assert.ok(pressedGlass.specularGradient !== null);
    assert.ok(pressedGlass.specularGradient.includes("85deg"));

    const opaqueFallback = SurfaceRecipeController.resolve(tokens, {
      tier: "floating",
      emphasis: "glass",
      tone: "brand",
      state: "rest",
      scheme: "dark",
      reducedTransparency: true,
    });
    assert.equal(opaqueFallback.backdropBlur, 0);
    assert.equal(opaqueFallback.backdropSaturation, 1);
    assert.equal(opaqueFallback.specularGradient, null);
  });

  await it("handles brutalist press shadow indent, neumorphic inset press, and focus ring", () => {
    const brutalTokens = buildTokensForPreset("brutalist");
    const brutalRest = SurfaceRecipeController.resolve(brutalTokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    const brutalPress = SurfaceRecipeController.resolve(brutalTokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "press",
      scheme: "light",
    });
    assert.equal(brutalRest.borderRadius, 0);
    assert.ok(brutalRest.boxShadow.includes("4px 4px 0px"));
    assert.ok(brutalPress.boxShadow.includes("1px 1px 0px"));
    assert.ok(brutalPress.transformTranslateY > 0);

    const neuroTokens = buildTokensForPreset("neumorphic");
    const neuroPress = SurfaceRecipeController.resolve(neuroTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "press",
      scheme: "light",
    });
    assert.ok(neuroPress.boxShadow.includes("inset"));

    const focused = SurfaceRecipeController.resolve(brutalTokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "focus",
      scheme: "light",
    });
    assert.ok(focused.focusRingShadow !== null);
  });

  await it("renders VolouxProvider, nested concentric SurfaceFrame, and InteractiveSurface on Web", () => {
    let pressCount = 0;
    let lastHover = false;

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass" }, scheme: "dark", testID: "provider-root" },
        createElement(
          SurfaceFrame,
          { tier: "raised", emphasis: "glass", radius: 20, padding: 6, testID: "outer-frame" },
          createElement(
            SurfaceFrame,
            { tier: "base", emphasis: "soft", padding: 4, testID: "inner-frame" },
            createElement(
              InteractiveSurface,
              {
                tier: "raised",
                emphasis: "solid",
                tone: "brand",
                testID: "action-surface",
                accessibilityLabel: "Confirm",
                onPress: () => {
                  pressCount += 1;
                },
                onHoverChange: (hovered: boolean) => {
                  lastHover = hovered;
                },
              },
              "Confirm",
            ),
          ),
        ),
      ),
    );

    try {
      const provider = tree.getByTestId("provider-root");
      assert.equal(provider.getAttribute("data-vx-scheme"), "dark");
      assert.equal(provider.getAttribute("data-vx-preset"), "liquid-glass");

      const outer = tree.getByTestId("outer-frame");
      const inner = tree.getByTestId("inner-frame");
      assert.equal(outer.getAttribute("data-vx-radius"), "20");
      assert.equal(outer.getAttribute("data-vx-inner-radius"), "14");
      assert.equal(inner.getAttribute("data-vx-radius"), "14");
      assert.equal(inner.getAttribute("data-vx-inner-radius"), "10");

      const action = tree.getByTestId("action-surface");
      assert.equal(action.getAttribute("data-vx-state"), "rest");

      act(() => {
        action.dispatchEvent(new MouseEvent("pointerover", { bubbles: true, cancelable: true }));
      });
      assert.equal(lastHover, true);
      assert.equal(action.getAttribute("data-vx-state"), "hover");

      DomTestController.dispatchPointer(action, "pointerdown");
      assert.equal(action.getAttribute("data-vx-state"), "press");

      DomTestController.dispatchPointer(action, "pointerup");
      action.click();
      assert.equal(pressCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("supports SSR static markup rendering without browser globals", () => {
    const html = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" }, scheme: "light" },
        createElement(SurfaceFrame, { tier: "raised", emphasis: "soft" }, "SSR Surface"),
      ),
    );
    assert.ok(html.includes('data-vx-scheme="light"'));
    assert.ok(html.includes('data-vx-preset="elevated"'));
    assert.ok(html.includes('data-vx-runtime="true"'));
    assert.ok(html.includes("SSR Surface"));
  });

  await it("does not compound radiusMultiplier on nested providers and switches presets cleanly", () => {
    let samePresetRadius = -1;
    let switchedPreset = "";
    let switchedMaterial = "";
    let switchedBrand = "";
    let switchedRadius = -1;

    function useSamePresetReader(): ReactElement {
      const config = useVolouxConfig();
      samePresetRadius = config.geometry.radiusBase;
      return createElement("span", null, "same");
    }

    function useSwitchedPresetReader(): ReactElement {
      const config = useVolouxConfig();
      switchedPreset = config.preset;
      switchedMaterial = config.surface.material;
      switchedBrand = config.palette.brand;
      switchedRadius = config.geometry.radiusBase;
      return createElement("span", null, "switched");
    }

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "liquid-glass", palette: { brand: "#E11D48" } }, scheme: "dark" },
        createElement(
          VolouxProvider,
          { config: { layout: { direction: "rtl" } } },
          createElement(useSamePresetReader),
        ),
        createElement(
          VolouxProvider,
          { config: { preset: "brutalist" } },
          createElement(useSwitchedPresetReader),
        ),
      ),
    );

    try {
      // Base radius 10 * 1.4 = 14; nested provider must stay 14, not 20
      assert.equal(samePresetRadius, 14);
      // Preset switch to brutalist must adopt brutalist surface/radius while preserving brand palette
      assert.equal(switchedPreset, "brutalist");
      assert.equal(switchedMaterial, "matte");
      assert.equal(switchedBrand, "#E11D48");
      assert.equal(switchedRadius, 0);
    } finally {
      tree.unmount();
    }
  });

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

  await it("emits canvas offset gap for solid focusRing and does not lift recessed surfaces on hover", () => {
    const elevatedTokens = buildTokensForPreset("elevated");
    const focused = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "focus",
      scheme: "light",
    });
    assert.ok(focused.focusRingShadow !== null);
    assert.ok(focused.focusRingShadow.includes(`0 0 0 2px ${elevatedTokens.light.canvas}`));
    assert.ok(focused.focusRingShadow.includes(`0 0 0 4px ${elevatedTokens.light.focusRing}`));

    const recessedHover = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "recessed",
      emphasis: "soft",
      tone: "neutral",
      state: "hover",
      scheme: "light",
    });
    assert.equal(recessedHover.transformTranslateY, 0);
  });

  await it("renders noiseOpacity overlay, respects suppressTransform, and propagates MotionConfigContext", () => {
    const captured: { value: MotionConfigContextValue | null } = { value: null };

    function useMotionReader(): ReactElement {
      captured.value = useContext(MotionConfigContext);
      return createElement("span", null, "motion");
    }

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "liquid-glass",
            motion: { durationScale: 1.5, reducedMotion: "fade" },
            layout: { direction: "rtl", scrollbar: "hidden" },
          },
          scheme: "dark",
          testID: "glass-provider",
        },
        createElement(useMotionReader),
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
      ),
    );

    try {
      const provider = tree.getByTestId("glass-provider");
      assert.equal(provider.getAttribute("dir"), "rtl");
      assert.equal(provider.getAttribute("data-vx-scrollbar"), "hidden");

      assert.ok(captured.value !== null);
      assert.equal(captured.value.durationScale, 1.5);
      assert.equal(captured.value.reducedMotion, "fade");
      assert.ok(captured.value.profile !== undefined);
      assert.ok(captured.value.easing !== undefined);
      assert.equal(typeof captured.value.layoutTransitions, "boolean");

      assert.ok(provider.style.getPropertyValue("--vx-motion-spring-micro-duration").length > 0);
      assert.ok(provider.style.getPropertyValue("--vx-motion-spring-micro-ease").length > 0);
      assert.ok(provider.style.getPropertyValue("--vx-motion-duration-base").length > 0);
      assert.ok(provider.style.getPropertyValue("--vx-motion-ease-standard").length > 0);

      const runtimeStyle = provider.querySelector('style[data-vx-runtime="true"]');
      assert.ok(runtimeStyle !== null);
      const runtimeCss = runtimeStyle.textContent;
      assert.ok(runtimeCss.includes("@keyframes vx-fade-out"));
      assert.ok(runtimeCss.includes("prefers-reduced-motion: reduce"));
      assert.ok(runtimeCss.includes('[data-vx-tilting="true"]'));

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

      const noiseOverlay = normal.querySelector('[data-vx-noise="true"]');
      assert.ok(noiseOverlay !== null);
    } finally {
      tree.unmount();
    }
  });

  await it("exposes --vx-brand, --vx-accent, and --vx-max-font-scale CSS custom properties", () => {
    let expectedMaxFontScale = "";

    function useConfigReader(): ReactElement {
      const config = useVolouxConfig();
      expectedMaxFontScale = String(config.typography.maxFontScale);
      return createElement("span", null, "vars");
    }

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            palette: { brand: "#2563EB", neutral: "#64748B" },
            color: { semantic: { accent: "#EC4899" } },
          },
          scheme: "light",
          testID: "vars-provider",
        },
        createElement(useConfigReader),
      ),
    );

    try {
      const provider = tree.getByTestId("vars-provider");
      assert.ok(provider.style.getPropertyValue("--vx-brand").length > 0);
      assert.ok(provider.style.getPropertyValue("--vx-accent").length > 0);
      assert.ok(expectedMaxFontScale.length > 0);
      assert.equal(provider.style.getPropertyValue("--vx-max-font-scale"), expectedMaxFontScale);
    } finally {
      tree.unmount();
    }
  });

  await it("tracks viewport breakpoints via useBreakpoint and updates on resize", () => {
    const captured: { state: BreakpointState | null } = { state: null };

    function useBreakpointReader(): ReactElement {
      captured.state = useBreakpoint();
      return createElement("span", null, captured.state.current);
    }

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" }, scheme: "light" },
        createElement(useBreakpointReader),
      ),
    );

    const originalWidth = globalThis.window.innerWidth;
    try {
      setViewportWidth(500);
      assert.ok(captured.state !== null);
      assert.equal(captured.state.width, 500);
      assert.equal(captured.state.current, "base");
      assert.equal(captured.state.isAbove("base"), true);
      assert.equal(captured.state.isAbove("sm"), false);
      assert.equal(captured.state.isBelow("sm"), true);

      setViewportWidth(800);
      assert.equal(captured.state.current, "md");
      assert.equal(captured.state.isAbove("md"), true);
      assert.equal(captured.state.isAbove("lg"), false);
      assert.equal(captured.state.isBelow("lg"), true);

      setViewportWidth(1400);
      assert.equal(captured.state.current, "xl");
      assert.equal(captured.state.isAbove("xl"), true);
      assert.equal(captured.state.isBelow("xxl"), true);
    } finally {
      Object.defineProperty(globalThis.window, "innerWidth", {
        configurable: true,
        writable: true,
        value: originalWidth,
      });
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

  await it("supports multi-ripple cap, magnetic spring return, and haptics on InteractiveSurface", () => {
    const vibrateCalls: unknown[] = [];

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            interaction: {
              press: { effect: "ripple" },
              hover: { magnetism: 0.6 },
              haptics: "standard",
            },
          },
          scheme: "light",
        },
        createElement(
          InteractiveSurface,
          { tier: "raised", emphasis: "solid", tone: "brand", testID: "ripple-btn" },
          "Press",
        ),
      ),
    );

    const originalVibrate = globalThis.navigator.vibrate;
    Object.defineProperty(globalThis.navigator, "vibrate", {
      configurable: true,
      writable: true,
      value: (pattern: unknown): boolean => {
        vibrateCalls.push(pattern);
        return true;
      },
    });

    try {
      const btn = tree.getByTestId("ripple-btn");

      // Resting magnetic transition uses micro-spring
      assert.equal(
        btn.style.transition,
        "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
      );

      // Hover switches to fast linear tracking
      act(() => {
        btn.dispatchEvent(new MouseEvent("pointerover", { bubbles: true, cancelable: true }));
      });
      assert.equal(btn.style.transition, "transform 40ms linear");

      // Fire 4 rapid presses — ripple array must cap at 3
      DomTestController.dispatchPointer(btn, "pointerdown");
      DomTestController.dispatchPointer(btn, "pointerdown");
      DomTestController.dispatchPointer(btn, "pointerdown");
      DomTestController.dispatchPointer(btn, "pointerdown");
      assert.equal(btn.querySelectorAll('[data-vx-ripple="true"]').length, 3);
      assert.equal(vibrateCalls.length, 4);

      // Leave restores micro-spring transition
      act(() => {
        btn.dispatchEvent(new MouseEvent("pointerout", { bubbles: true, cancelable: true }));
      });
      assert.equal(
        btn.style.transition,
        "transform var(--vx-motion-spring-micro-duration) var(--vx-motion-spring-micro-ease)",
      );
    } finally {
      Object.defineProperty(globalThis.navigator, "vibrate", {
        configurable: true,
        writable: true,
        value: originalVibrate,
      });
      tree.unmount();
    }
  });

  await it("resolves distinct optical, border, and elevation recipes for all 8 new styles", () => {
    const clayTokens = buildTokensForPreset("claymorphic");
    const clayRest = SurfaceRecipeController.resolve(clayTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    const clayPress = SurfaceRecipeController.resolve(clayTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "press",
      scheme: "light",
    });
    assert.ok(clayRest.boxShadow.includes("inset 0 2px 4px"));
    assert.ok(clayPress.boxShadow.includes("inset 0px 3px 8px"));
    assert.ok(clayRest.specularGradient !== null);

    const skeuoTokens = buildTokensForPreset("skeuomorphic");
    const skeuoRest = SurfaceRecipeController.resolve(skeuoTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    const skeuoPress = SurfaceRecipeController.resolve(skeuoTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "press",
      scheme: "light",
    });
    assert.equal(skeuoRest.borderStyle, "bevel");
    assert.ok(skeuoRest.fresnelRimGradient?.includes("inset 0 -1px 1px") === true);
    assert.ok(skeuoPress.boxShadow.includes("inset 0px 2px 5px"));

    const neonTokens = buildTokensForPreset("cyber-neon");
    const neonDark = SurfaceRecipeController.resolve(neonTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "hover",
      scheme: "dark",
    });
    assert.equal(neonDark.borderStyle, "neon-edge");
    assert.ok(neonDark.boxShadow.includes("0px 0px"));
    assert.ok(neonDark.fresnelRimGradient?.includes("inset 0 0 8px") === true);

    const bentoTokens = buildTokensForPreset("bento");
    const bentoRecipe = SurfaceRecipeController.resolve(bentoTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    assert.equal(bentoRecipe.borderStyle, "top-highlight");
    assert.ok(bentoRecipe.fresnelRimGradient?.includes("inset 0 1px 0") === true);

    const terminalTokens = buildTokensForPreset("terminal");
    const terminalRecipe = SurfaceRecipeController.resolve(terminalTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "brand",
      state: "rest",
      scheme: "dark",
    });
    assert.ok(terminalRecipe.specularGradient?.includes("repeating-linear-gradient") === true);

    const acrylicTokens = buildTokensForPreset("frosted-acrylic");
    const acrylicRecipe = SurfaceRecipeController.resolve(acrylicTokens, {
      tier: "raised",
      emphasis: "glass",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    assert.ok(acrylicRecipe.backdropBlur > 0);
    assert.ok(acrylicRecipe.noiseOpacity >= 0.02);
  });

  await it("emits dark shadows in dark mode for layered-shadow and clay-puff presets", () => {
    const elevatedTokens = buildTokensForPreset("elevated");
    const elevatedDark = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    assert.ok(extractFirstColorLuminance(elevatedDark.boxShadow) < 0.2);
    assert.ok(elevatedDark.elevationShadowOpacity >= 0.35);

    const clayTokens = buildTokensForPreset("claymorphic");
    const clayDarkNeutral = SurfaceRecipeController.resolve(clayTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    const clayDarkBrand = SurfaceRecipeController.resolve(clayTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "rest",
      scheme: "dark",
    });
    assert.ok(extractFirstColorLuminance(clayDarkNeutral.boxShadow) < 0.2);
    assert.ok(extractFirstColorLuminance(clayDarkBrand.boxShadow) < 0.25);
  });

  await it("preserves high contrast on tier=inverted across hover, press, and outline", () => {
    const elevatedTokens = buildTokensForPreset("elevated");
    for (const state of ["rest", "hover", "press"] as const) {
      for (const emphasis of ["soft", "outline"] as const) {
        const recipe = SurfaceRecipeController.resolve(elevatedTokens, {
          tier: "inverted",
          emphasis,
          tone: "neutral",
          state,
          scheme: "light",
        });
        const bgL = ColorSpaceController.parseToOklch(recipe.backgroundColor).l;
        const fgL = ColorSpaceController.parseToOklch(recipe.foregroundColor).l;
        assert.ok(bgL < 0.35, `expected dark inverted bg for ${emphasis}/${state}, got l=${bgL}`);
        assert.ok(fgL > 0.9, `expected light inverted fg for ${emphasis}/${state}, got l=${fgL}`);
      }
    }
  });

  await it("preserves preset identity on emphasis=outline for cyber-neon, brutalist, and liquid-glass", () => {
    const neonTokens = buildTokensForPreset("cyber-neon");
    const neonOutline = SurfaceRecipeController.resolve(neonTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    assert.equal(neonOutline.borderStyle, "neon-edge");

    const brutalTokens = buildTokensForPreset("brutalist");
    const brutalOutline = SurfaceRecipeController.resolve(brutalTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    assert.equal(brutalOutline.borderColor, brutalTokens.light.foreground);
    assert.ok(brutalOutline.borderWidth >= 2);

    const glassTokens = buildTokensForPreset("liquid-glass");
    const glassOutline = SurfaceRecipeController.resolve(glassTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
      reducedTransparency: false,
    });
    assert.ok(glassOutline.backdropBlur > 0);
  });

  await it("carves inset cavities on tier=recessed for neumorphic, claymorphic, and skeuomorphic", () => {
    for (const preset of ["neumorphic", "claymorphic", "skeuomorphic"] as const) {
      const tokens = buildTokensForPreset(preset);
      const recessed = SurfaceRecipeController.resolve(tokens, {
        tier: "recessed",
        emphasis: "soft",
        tone: "neutral",
        state: "rest",
        scheme: "light",
      });
      assert.ok(recessed.boxShadow.includes("inset"), `expected inset cavity for ${preset}`);
    }
  });

  await it("supports orthogonal invalid+focused state and distinct double focus ring", () => {
    const outlinedTokens = buildTokensForPreset("outlined");
    const solidTokens = buildTokensForPreset("elevated");

    const invalidFocused = SurfaceRecipeController.resolve(solidTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "hover",
      focused: true,
      invalid: true,
      scheme: "light",
    });
    assert.equal(invalidFocused.borderColor, solidTokens.light.ramps.danger.step9);
    assert.ok(invalidFocused.focusRingShadow !== null);

    const doubleRing = SurfaceRecipeController.resolve(outlinedTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "rest",
      focused: true,
      scheme: "light",
    });
    const solidRing = SurfaceRecipeController.resolve(solidTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "rest",
      focused: true,
      scheme: "light",
    });
    assert.ok(doubleRing.focusRingShadow !== null);
    assert.ok(solidRing.focusRingShadow !== null);
    assert.notEqual(doubleRing.focusRingShadow, solidRing.focusRingShadow);
    assert.ok(doubleRing.focusRingShadow.includes(outlinedTokens.light.foreground));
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

  await it("separates neutral and chromatic soft surfaces in dark and light modes with clean rims", () => {
    const elevatedTokens = buildTokensForPreset("elevated");

    const darkNeutralRest = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    const darkNeutralHover = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "hover",
      scheme: "dark",
    });
    const darkNeutralPress = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "press",
      scheme: "dark",
    });
    assert.equal(darkNeutralRest.backgroundColor, "rgba(255, 255, 255, 0.08)");
    assert.equal(darkNeutralHover.backgroundColor, "rgba(255, 255, 255, 0.13)");
    assert.equal(darkNeutralPress.backgroundColor, "rgba(255, 255, 255, 0.18)");
    assert.equal(darkNeutralRest.borderColor, "rgba(255, 255, 255, 0.09)");

    const darkBrandSoft = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "rest",
      scheme: "dark",
    });
    assert.equal(darkBrandSoft.foregroundColor, elevatedTokens.dark.ramps.brand.step11);
    assert.ok(darkBrandSoft.backgroundColor.includes("0.16"));
    assert.ok(darkBrandSoft.borderColor.includes("0.28"));

    const lightNeutralRest = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    assert.notEqual(lightNeutralRest.backgroundColor, "#ffffff");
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

  await it("emits role font CSS vars, dark font smoothing, and diffs typography cleanly on nested preset switch", () => {
    let editorialBodyRole = "";
    let terminalBodyRole = "";

    function useEditorialReader(): ReactElement {
      const cfg = useVolouxConfig();
      editorialBodyRole = cfg.typography.roles.body;
      return createElement("span", null, "editorial");
    }

    function useTerminalReader(): ReactElement {
      const cfg = useVolouxConfig();
      terminalBodyRole = cfg.typography.roles.body;
      return createElement("span", null, "terminal");
    }

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated" }, scheme: "dark", testID: "root-provider" },
        createElement(
          VolouxProvider,
          { config: { preset: "editorial" }, testID: "editorial-provider" },
          createElement(useEditorialReader),
        ),
        createElement(
          VolouxProvider,
          { config: { preset: "terminal" }, testID: "terminal-provider" },
          createElement(useTerminalReader),
        ),
      ),
    );

    try {
      const root = tree.getByTestId("root-provider");
      assert.ok(root.style.getPropertyValue("--vx-font-body").length > 0);
      assert.ok(root.style.getPropertyValue("--vx-font-heading").length > 0);
      assert.ok(root.style.getPropertyValue("--vx-font-ui").length > 0);

      const editorial = tree.getByTestId("editorial-provider");
      assert.equal(editorialBodyRole, "serif");
      assert.ok(editorial.style.getPropertyValue("--vx-font-body").includes("Newsreader"));

      const terminal = tree.getByTestId("terminal-provider");
      assert.equal(terminalBodyRole, "mono");
      assert.ok(terminal.style.getPropertyValue("--vx-font-body").includes("JetBrains Mono"));
    } finally {
      tree.unmount();
    }
  });

  await it("enforces concentric innerRadius floor on rounded presets while keeping brutalist at 0", () => {
    const elevatedTokens = buildTokensForPreset("elevated");
    const rounded = SurfaceRecipeController.resolve(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
      radius: 10,
      padding: 16,
    });
    assert.equal(rounded.innerRadius, 4);

    const brutalTokens = buildTokensForPreset("brutalist");
    const brutal = SurfaceRecipeController.resolve(brutalTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
      padding: 16,
    });
    assert.equal(brutal.borderRadius, 0);
    assert.equal(brutal.innerRadius, 0);
  });

  await it("preserves interaction gestures, dragAndDrop, resizing, and scrubbing across nested preset switches", () => {
    let nestedConfig: ReturnType<typeof useVolouxConfig> | undefined;

    function useNestedReader(): ReactElement {
      nestedConfig = useVolouxConfig();
      return createElement("span", null, "nested");
    }

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            interaction: {
              gestures: { swipeThresholdPx: 72, pinchZoom: false },
              dragAndDrop: { dropPreviewStyle: "slot", autoScrollEdgePx: 64 },
              resizing: { snapToGridPx: 12, handleHitWidthPx: 14 },
              scrubbing: { sensitivity: 2, holdRepeatIntervalMs: 50 },
            },
          },
        },
        createElement(
          VolouxProvider,
          {
            config: { preset: "brutalist", interaction: { resizing: { doubleClickReset: false } } },
          },
          createElement(useNestedReader),
        ),
      ),
    );

    try {
      assert.ok(nestedConfig !== undefined);
      assert.equal(nestedConfig.preset, "brutalist");
      assert.equal(nestedConfig.interaction.gestures.swipeThresholdPx, 72);
      assert.equal(nestedConfig.interaction.gestures.pinchZoom, false);
      assert.equal(nestedConfig.interaction.dragAndDrop.dropPreviewStyle, "slot");
      assert.equal(nestedConfig.interaction.dragAndDrop.autoScrollEdgePx, 64);
      assert.equal(nestedConfig.interaction.resizing.snapToGridPx, 12);
      assert.equal(nestedConfig.interaction.resizing.handleHitWidthPx, 14);
      assert.equal(nestedConfig.interaction.resizing.doubleClickReset, false);
      assert.equal(nestedConfig.interaction.scrubbing.sensitivity, 2);
      assert.equal(nestedConfig.interaction.scrubbing.holdRepeatIntervalMs, 50);
    } finally {
      tree.unmount();
    }
  });

  await it("honors neutral glass translucency.opacity, custom surface/border, borderless dark cards, bottom-lip, and shadowTint", () => {
    const appleGlassTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "liquid-glass",
        palette: { brand: "#007AFF", neutral: "#8E8E93" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 14 },
        surface: { translucency: { opacity: 0.52, blur: 24, tintStrength: 0 } },
      }),
    );
    const appleGlass = SurfaceRecipeController.resolve(appleGlassTokens, {
      tier: "raised",
      emphasis: "glass",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    assert.equal(appleGlass.backgroundColor, "rgba(255, 255, 255, 0.52)");

    const raycastTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "frosted-acrylic",
        palette: { brand: "#FF6363", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        color: { surface: { dark: "#1C1C1E" } },
        surface: { translucency: { opacity: 0.72, blur: 20, tintStrength: 0.2 } },
      }),
    );
    const raycastGlass = SurfaceRecipeController.resolve(raycastTokens, {
      tier: "raised",
      emphasis: "glass",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    assert.ok(raycastGlass.backgroundColor.endsWith(", 0.72)"));

    const spotifyTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "elevated",
        palette: { brand: "#1DB954", neutral: "#727272" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 8 },
        color: {
          canvas: { dark: "#121212" },
          surface: { dark: "#181818" },
          surfaceRecessed: { dark: "#0A0A0A" },
          preserveBrandSeed: true,
        },
        surface: { border: { width: 0 } },
      }),
    );
    const spotifyCardRest = SurfaceRecipeController.resolve(spotifyTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    const spotifyCardHover = SurfaceRecipeController.resolve(spotifyTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "hover",
      scheme: "dark",
    });
    const spotifyRecessed = SurfaceRecipeController.resolve(spotifyTokens, {
      tier: "recessed",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "dark",
    });
    assert.equal(spotifyCardRest.backgroundColor, "#181818");
    assert.ok(
      ColorSpaceController.parseToOklch(spotifyCardHover.backgroundColor).l >
        ColorSpaceController.parseToOklch(spotifyCardRest.backgroundColor).l,
    );
    assert.equal(spotifyRecessed.backgroundColor, "#0a0a0a");
    assert.equal(spotifyCardRest.borderWidth, 0);
    assert.equal(spotifyCardRest.borderStyle, "none");
    assert.equal(spotifyCardRest.borderColor, "transparent");

    const duolingoTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#58CC02", neutral: "#777777" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 14 },
        color: { border: { light: "#E5E5E5" }, preserveBrandSeed: true },
        surface: {
          border: { width: 2, style: "solid", opacity: 1 },
          elevation: { model: "bottom-lip", intensity: 1, offsetScale: 1 },
        },
      }),
    );
    const duoBtnRest = SurfaceRecipeController.resolve(duolingoTokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    const duoBtnPress = SurfaceRecipeController.resolve(duolingoTokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "press",
      scheme: "light",
    });
    const duoCardRest = SurfaceRecipeController.resolve(duolingoTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    assert.ok(duoBtnRest.boxShadow.startsWith("0 4px 0px 0px #"));
    assert.ok(
      extractFirstColorLuminance(duoBtnRest.boxShadow) <
        ColorSpaceController.parseToOklch(duolingoTokens.light.ramps.brand.step9).l,
    );
    assert.ok(duoBtnPress.boxShadow.startsWith("0 0px 0px 0px #"));
    assert.equal(duoBtnPress.transformTranslateY, 4);
    assert.equal(duoCardRest.borderColor, "#e5e5e5");
    assert.equal(duoCardRest.boxShadow, "0 4px 0px 0px #e5e5e5");

    const stripeTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "elevated",
        palette: { brand: "#635BFF", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 8 },
        surface: {
          border: { colorMode: "tone" },
          elevation: { model: "layered-shadow", intensity: 1, shadowTint: "brand" },
        },
      }),
    );
    const stripeCard = SurfaceRecipeController.resolve(stripeTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    assert.equal(stripeCard.borderColor, stripeTokens.light.ramps.brand.step9);
    assert.equal(stripeCard.boxShadow.includes("rgba(15, 23, 42,"), false);

    const hardBrandTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "brutalist",
        palette: { brand: "#FF385C", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 0 },
        surface: { elevation: { model: "hard-offset", shadowTint: "brand" } },
      }),
    );
    const hardBrand = SurfaceRecipeController.resolve(hardBrandTokens, {
      tier: "raised",
      emphasis: "outline",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    assert.ok(hardBrand.boxShadow.includes(hardBrandTokens.light.ramps.brand.step9));
  });

  await it("preserves new color, surface, typographyScale, and defaults fields across nested VolouxProviders", () => {
    let samePresetConfig: ReturnType<typeof useVolouxConfig> | undefined;
    let switchedPresetConfig: ReturnType<typeof useVolouxConfig> | undefined;

    function useSameReader(): ReactElement {
      samePresetConfig = useVolouxConfig();
      return createElement("span", null, "same");
    }

    function useSwitchedReader(): ReactElement {
      switchedPresetConfig = useVolouxConfig();
      return createElement("span", null, "switched");
    }

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            color: {
              brand: { light: "#171717", dark: "#FFFFFF" },
              surface: { dark: "#111111" },
              surfaceRecessed: { dark: "#050505" },
              foreground: { dark: "#EDEDED" },
              border: { dark: "#262626" },
              preserveBrandSeed: true,
            },
            surface: { border: { colorMode: "strong" }, elevation: { shadowTint: "brand" } },
            typographyScale: {
              roles: { heading: "display", ui: "mono" },
              headingLetterSpacing: -0.03,
              headingTransform: "uppercase",
              uiTransform: "uppercase",
            },
            defaults: {
              button: { shape: "pill", fontWeight: "bold", textTransform: "uppercase" },
              input: { shape: "pill" },
              card: { emphasis: "outline", tier: "base", radius: "sm" },
              badge: { emphasis: "soft", shape: "rounded", textTransform: "uppercase" },
              tabs: { variant: "segmented" },
              avatar: { shape: "square" },
            },
          },
          scheme: "dark",
        },
        createElement(
          VolouxProvider,
          { config: { layout: { direction: "rtl" } } },
          createElement(useSameReader),
        ),
        createElement(
          VolouxProvider,
          { config: { preset: "flat" } },
          createElement(useSwitchedReader),
        ),
      ),
    );

    try {
      assert.ok(samePresetConfig !== undefined);
      assert.equal(samePresetConfig.color.brand.dark, "#FFFFFF");
      assert.equal(samePresetConfig.color.surface.dark, "#111111");
      assert.equal(samePresetConfig.color.preserveBrandSeed, true);
      assert.equal(samePresetConfig.surface.border.colorMode, "strong");
      assert.equal(samePresetConfig.surface.elevation.shadowTint, "brand");
      assert.equal(samePresetConfig.typography.roles.heading, "display");
      assert.equal(samePresetConfig.typography.roles.ui, "mono");
      assert.equal(samePresetConfig.typography.headingLetterSpacing, -0.03);
      assert.equal(samePresetConfig.typography.headingTransform, "uppercase");
      assert.equal(samePresetConfig.typography.uiTransform, "uppercase");
      assert.equal(samePresetConfig.defaults.button.shape, "pill");
      assert.equal(samePresetConfig.defaults.card.emphasis, "outline");
      assert.equal(samePresetConfig.defaults.card.radius, "sm");
      assert.equal(samePresetConfig.defaults.badge.textTransform, "uppercase");
      assert.equal(samePresetConfig.defaults.tabs.variant, "segmented");

      assert.ok(switchedPresetConfig !== undefined);
      assert.equal(switchedPresetConfig.preset, "flat");
      assert.equal(switchedPresetConfig.color.brand.dark, "#FFFFFF");
      assert.equal(switchedPresetConfig.color.surface.dark, "#111111");
      assert.equal(switchedPresetConfig.color.surfaceRecessed.dark, "#050505");
      assert.equal(switchedPresetConfig.color.foreground.dark, "#EDEDED");
      assert.equal(switchedPresetConfig.color.border.dark, "#262626");
      assert.equal(switchedPresetConfig.color.preserveBrandSeed, true);
      assert.equal(switchedPresetConfig.surface.border.colorMode, "strong");
      assert.equal(switchedPresetConfig.surface.elevation.shadowTint, "brand");
      assert.equal(switchedPresetConfig.typography.roles.heading, "display");
      assert.equal(switchedPresetConfig.typography.roles.ui, "mono");
      assert.equal(switchedPresetConfig.typography.headingLetterSpacing, -0.03);
      assert.equal(switchedPresetConfig.typography.headingTransform, "uppercase");
      assert.equal(switchedPresetConfig.typography.uiTransform, "uppercase");
      assert.equal(switchedPresetConfig.defaults.button.shape, "pill");
      assert.equal(switchedPresetConfig.defaults.button.fontWeight, "bold");
      assert.equal(switchedPresetConfig.defaults.button.textTransform, "uppercase");
      assert.equal(switchedPresetConfig.defaults.input.shape, "pill");
      assert.deepEqual(switchedPresetConfig.defaults.card, {
        emphasis: "outline",
        tier: "base",
        radius: "sm",
      });
      assert.deepEqual(switchedPresetConfig.defaults.badge, {
        emphasis: "soft",
        shape: "rounded",
        textTransform: "uppercase",
      });
      assert.deepEqual(switchedPresetConfig.defaults.tabs, { variant: "segmented" });
      assert.deepEqual(switchedPresetConfig.defaults.avatar, { shape: "square" });
    } finally {
      tree.unmount();
    }
  });

  await it("preserves brand step9 on solid selected state while using step10 on solid hover and press", () => {
    const tokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#58CC02", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        color: { preserveBrandSeed: true },
      }),
    );

    for (const scheme of ["light", "dark"] as const) {
      const ramp = tokens[scheme].ramps.brand;
      const restRecipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "solid",
        tone: "brand",
        state: "rest",
        scheme,
      });
      const selectedStateRecipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "solid",
        tone: "brand",
        state: "selected",
        scheme,
      });
      const selectedFlagRecipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "solid",
        tone: "brand",
        state: "rest",
        selected: true,
        scheme,
      });
      const hoverRecipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "solid",
        tone: "brand",
        state: "hover",
        scheme,
      });
      const selectedHoverRecipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "solid",
        tone: "brand",
        state: "hover",
        selected: true,
        scheme,
      });
      const pressRecipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "solid",
        tone: "brand",
        state: "press",
        scheme,
      });

      assert.equal(restRecipe.backgroundColor, ramp.step9);
      assert.equal(selectedStateRecipe.backgroundColor, ramp.step9);
      assert.equal(selectedFlagRecipe.backgroundColor, ramp.step9);
      assert.equal(hoverRecipe.backgroundColor, ramp.step10);
      assert.equal(selectedHoverRecipe.backgroundColor, ramp.step10);
      assert.equal(pressRecipe.backgroundColor, ramp.step10);
      assert.notEqual(ramp.step9, ramp.step10);
    }
  });

  await it("propagates foregroundMuted, radiusMultiplier, input.borderless, and switch.shape across nested providers without compounding", () => {
    let samePresetConfig: ReturnType<typeof useVolouxConfig> | undefined;
    let switchedPresetConfig: ReturnType<typeof useVolouxConfig> | undefined;

    function useSameReader(): ReactElement {
      samePresetConfig = useVolouxConfig();
      return createElement("span", null, "same");
    }

    function useSwitchedReader(): ReactElement {
      switchedPresetConfig = useVolouxConfig();
      return createElement("span", null, "switched");
    }

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "flat",
            color: { foregroundMuted: { light: "#555555", dark: "#9CA3AF" } },
            geometryScale: { radiusMultiplier: 2 },
            defaults: { input: { borderless: true }, switch: { shape: "rounded" } },
          },
        },
        createElement(
          VolouxProvider,
          { config: { layout: { direction: "rtl" } } },
          createElement(useSameReader),
        ),
        createElement(
          VolouxProvider,
          { config: { preset: "elevated" } },
          createElement(useSwitchedReader),
        ),
      ),
    );

    try {
      assert.ok(samePresetConfig !== undefined);
      assert.equal(samePresetConfig.color.foregroundMuted.light, "#555555");
      assert.equal(samePresetConfig.color.foregroundMuted.dark, "#9CA3AF");
      assert.equal(samePresetConfig.geometry.radiusMultiplier, 2);
      assert.equal(samePresetConfig.geometry.radiusBase, 20);
      assert.equal(samePresetConfig.defaults.input.borderless, true);
      assert.equal(samePresetConfig.defaults.switch.shape, "rounded");

      assert.ok(switchedPresetConfig !== undefined);
      assert.equal(switchedPresetConfig.preset, "elevated");
      assert.equal(switchedPresetConfig.color.foregroundMuted.light, "#555555");
      assert.equal(switchedPresetConfig.color.foregroundMuted.dark, "#9CA3AF");
      assert.equal(switchedPresetConfig.geometry.radiusMultiplier, 2);
      assert.equal(switchedPresetConfig.geometry.radiusBase, 20);
      assert.equal(switchedPresetConfig.defaults.input.borderless, true);
      assert.equal(switchedPresetConfig.defaults.switch.shape, "rounded");
    } finally {
      tree.unmount();
    }
  });

  await it("emits borderStyle none for border.width 0 and preserves folded Fresnel rim alphas", () => {
    const borderlessTokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#2563EB", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 8 },
        surface: { border: { width: 0 } },
      }),
    );
    const borderlessRecipe = SurfaceRecipeController.resolve(borderlessTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    assert.equal(borderlessRecipe.borderWidth, 0);
    assert.equal(borderlessRecipe.borderStyle, "none");
    assert.equal(borderlessRecipe.borderColor, "transparent");

    const presetsToCheck: ReadonlyArray<{
      readonly preset: "claymorphic" | "skeuomorphic" | "cyber-neon";
      readonly scheme: "light" | "dark";
      readonly expectedSubstrings: readonly string[];
    }> = [
      {
        preset: "claymorphic",
        scheme: "light",
        expectedSubstrings: ["rgba(255, 255, 255, 0.093)"],
      },
      { preset: "claymorphic", scheme: "dark", expectedSubstrings: ["rgba(255, 255, 255, 0.072)"] },
      {
        preset: "skeuomorphic",
        scheme: "light",
        expectedSubstrings: ["rgba(255, 255, 255, 0.055)"],
      },
      {
        preset: "skeuomorphic",
        scheme: "dark",
        expectedSubstrings: ["rgba(255, 255, 255, 0.043)"],
      },
      {
        preset: "cyber-neon",
        scheme: "light",
        expectedSubstrings: ["rgba(255, 255, 255, 0.116)", "rgba(255, 255, 255, 0.068)"],
      },
      {
        preset: "cyber-neon",
        scheme: "dark",
        expectedSubstrings: ["rgba(255, 255, 255, 0.09)", "rgba(255, 255, 255, 0.052)"],
      },
    ];

    for (const check of presetsToCheck) {
      const tokens = TokenCompilerController.compile(
        ConfigController.resolve({
          version: "1.0",
          preset: check.preset,
          palette: { brand: "#2563EB", neutral: "#64748B" },
          typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
          geometry: { spacingUnit: 4, radiusBase: 8 },
        }),
      );
      const recipe = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "soft",
        tone: "neutral",
        state: "rest",
        scheme: check.scheme,
      });
      const rim = recipe.fresnelRimGradient;
      assert.ok(rim !== null);
      for (const expected of check.expectedSubstrings) {
        assert.ok(rim.includes(expected));
      }
    }
  });

  await it("resolves hover-lift elevation and borderless chromatic surfaces when border opacity is 0", () => {
    const tokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "outlined",
        palette: { brand: "#6190AA", neutral: "#857569" },
        typography: { fontFamily: { sans: ["Instrument Sans", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        color: {
          canvas: { light: "#FBF7F4", dark: "#201D1E" },
          surface: { light: "#FFFFFF", dark: "#2E292A" },
          foreground: { light: "#302728", dark: "#FBF7F4" },
          border: { light: "#DED2C8", dark: "#403A3B" },
          borderStrong: { light: "#C7B8AC", dark: "#5B5254" },
        },
        surface: {
          border: { width: 1, style: "solid", opacity: 0, colorMode: "subtle" },
          elevation: {
            model: "hover-lift",
            intensity: 1,
            offsetScale: 1,
            shadowTint: "foreground",
          },
        },
        interaction: {
          press: { scale: 0.96, opacity: 1, effect: "tint" },
          hover: { lift: 1, glow: 0, magnetism: 0 },
        },
      }),
    );

    const raisedRest = SurfaceRecipeController.resolve(tokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    const raisedHover = SurfaceRecipeController.resolve(tokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "hover",
      scheme: "light",
    });
    const raisedPress = SurfaceRecipeController.resolve(tokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "press",
      scheme: "light",
    });
    const floatingRest = SurfaceRecipeController.resolve(tokens, {
      tier: "floating",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    });
    const recessedHover = SurfaceRecipeController.resolve(tokens, {
      tier: "recessed",
      emphasis: "outline",
      tone: "neutral",
      state: "hover",
      scheme: "light",
    });
    const darkSoftBrand = SurfaceRecipeController.resolve(tokens, {
      tier: "base",
      emphasis: "soft",
      tone: "brand",
      state: "rest",
      scheme: "dark",
    });

    assert.equal(raisedRest.boxShadow, "none");
    assert.equal(raisedRest.borderWidth, 0);
    assert.equal(raisedRest.borderStyle, "none");
    assert.ok(raisedHover.boxShadow.startsWith("0 6px 16px -2px rgba("));
    assert.equal(raisedPress.boxShadow, "none");
    assert.equal(raisedPress.transformTranslateY, 1);
    assert.ok(floatingRest.boxShadow.startsWith("0 6px 16px -2px rgba("));
    assert.equal(floatingRest.borderWidth, 1);
    assert.equal(floatingRest.borderColor, "#ded2c8");
    assert.equal(recessedHover.boxShadow, "none");
    assert.equal(darkSoftBrand.borderWidth, 0);
    assert.equal(darkSoftBrand.borderStyle, "none");
  });
});
