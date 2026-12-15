import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { act, createElement, useContext } from "react";

import { resolveConfig, validPresets } from "@voloux/config";
import { MotionConfigContext } from "@voloux/motion";
import { dispatchPointer, renderSsr, renderWeb } from "@voloux/test-utils";
import { compileTokens } from "@voloux/tokens";

import {
  InteractiveSurface,
  SurfaceFrame,
  VolouxProvider,
  resolveSurfaceRecipe,
  useBreakpoint,
  useVolouxConfig,
} from "../dist/index.web.js";

import type { ReactElement } from "react";

import type { VolouxPreset } from "@voloux/config";
import type { MotionConfigContextValue } from "@voloux/motion";

import type { BreakpointState } from "../dist/index.web.js";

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

function buildTokensForPreset(preset: VolouxPreset): ReturnType<typeof compileTokens> {
  return compileTokens(
    resolveConfig({
      version: "1.0",
      preset,
      palette: { brand: "#2563EB", neutral: "#64748B" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 12 },
    }),
  );
}

await describe("@voloux/surface", async () => {
  await it("resolves deterministic 4-layer surface recipes across all 8 presets, schemes, and reduced transparency", () => {
    for (const preset of validPresets) {
      const tokens = buildTokensForPreset(preset);
      for (const scheme of ["light", "dark"] as const) {
        for (const reducedTransparency of [false, true]) {
          const recipe = resolveSurfaceRecipe(tokens, {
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
    const restGlass = resolveSurfaceRecipe(tokens, {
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

    const pressedGlass = resolveSurfaceRecipe(tokens, {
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

    const opaqueFallback = resolveSurfaceRecipe(tokens, {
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
    const brutalRest = resolveSurfaceRecipe(brutalTokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    const brutalPress = resolveSurfaceRecipe(brutalTokens, {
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
    const neuroPress = resolveSurfaceRecipe(neuroTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "press",
      scheme: "light",
    });
    assert.ok(neuroPress.boxShadow.includes("inset"));

    const focused = resolveSurfaceRecipe(brutalTokens, {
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

    const tree = renderWeb(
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

      dispatchPointer(action, "pointerdown");
      assert.equal(action.getAttribute("data-vx-state"), "press");

      dispatchPointer(action, "pointerup");
      action.click();
      assert.equal(pressCount, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("supports SSR static markup rendering without browser globals", () => {
    const html = renderSsr(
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

    const tree = renderWeb(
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
    const tree = renderWeb(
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
    const focused = resolveSurfaceRecipe(elevatedTokens, {
      tier: "raised",
      emphasis: "soft",
      tone: "brand",
      state: "focus",
      scheme: "light",
    });
    assert.ok(focused.focusRingShadow !== null);
    assert.ok(focused.focusRingShadow.includes(`0 0 0 2px ${elevatedTokens.light.canvas}`));
    assert.ok(focused.focusRingShadow.includes(`0 0 0 4px ${elevatedTokens.light.focusRing}`));

    const recessedHover = resolveSurfaceRecipe(elevatedTokens, {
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

    const tree = renderWeb(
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

    const tree = renderWeb(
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

    const tree = renderWeb(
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
    const tree = renderWeb(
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

    const tree = renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            preset: "elevated",
            interaction: {
              press: { effect: "ripple" },
              hover: { magnetism: 0.6 },
              haptics: { enabled: true, intensity: "standard" },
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
      dispatchPointer(btn, "pointerdown");
      dispatchPointer(btn, "pointerdown");
      dispatchPointer(btn, "pointerdown");
      dispatchPointer(btn, "pointerdown");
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
});
