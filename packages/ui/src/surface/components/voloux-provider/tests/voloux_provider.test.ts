import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";

import { act, createElement, useContext } from "react";
import { createRoot } from "react-dom/client";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { MotionConfigContext } from "@voloux/ui/motion";
import { useVolouxConfig, useVolouxContext } from "@voloux/ui/surface";

import { SurfaceFrame } from "../../../../../dist/surface/components/surface-frame/index.web.js";
import { VolouxProvider } from "../../../../../dist/surface/components/voloux-provider/index.web.js";

import type { ReactElement } from "react";

import type { MotionConfigContextValue } from "@voloux/ui/motion";

function createContrastMatchMediaMock(initialMore: boolean): {
  readonly matchMedia: (query: string) => Record<string, unknown>;
  readonly setMore: (nextMore: boolean) => void;
} {
  let matchesMore = initialMore;
  const listeners = new Set<() => void>();

  return {
    matchMedia: (query: string): Record<string, unknown> => ({
      matches: query === "(prefers-contrast: more)" ? matchesMore : false,
      media: query,
      onchange: null,
      addEventListener: (_type: string, listener: EventListenerOrEventListenerObject): void => {
        if (typeof listener === "function") {
          listeners.add(() => {
            listener(new Event("change"));
          });
        }
      },
      removeEventListener: (_type: string, _listener: EventListenerOrEventListenerObject): void => {
        // cleaned up on unmount
      },
      addListener: (): void => undefined,
      removeListener: (): void => undefined,
      dispatchEvent: (): boolean => true,
    }),
    setMore: (nextMore: boolean): void => {
      matchesMore = nextMore;
      for (const listener of listeners) {
        listener();
      }
    },
  };
}

await describe("VolouxProvider", async () => {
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
      assert.equal(samePresetRadius, 14);
      assert.equal(switchedPreset, "brutalist");
      assert.equal(switchedMaterial, "matte");
      assert.equal(switchedBrand, "#E11D48");
      assert.equal(switchedRadius, 0);
    } finally {
      tree.unmount();
    }
  });

  await it("propagates MotionConfigContext, motion CSS vars, runtime CSS, and layout attributes", () => {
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
      assert.ok(terminal.style.getPropertyValue("--vx-font-quote").includes("JetBrains Mono"));
    } finally {
      tree.unmount();
    }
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

  await it("elevates data-vx-contrast to high when prefers-contrast: more matches and respectSystemContrast is true", () => {
    const env = DomTestController.createDomEnv();
    const media = createContrastMatchMediaMock(true);
    Object.defineProperty(globalThis, "matchMedia", {
      configurable: true,
      writable: true,
      value: media.matchMedia,
    });
    const container = env.document.createElement("div");
    env.document.body.append(container);
    const root = createRoot(container);

    try {
      act(() => {
        root.render(
          createElement(
            "div",
            null,
            createElement(
              VolouxProvider,
              {
                config: { preset: "elevated", color: { respectSystemContrast: true } },
                scheme: "light",
                testID: "contrast-elevated",
              },
              "Elevated",
            ),
            createElement(
              VolouxProvider,
              {
                config: { preset: "elevated", color: { respectSystemContrast: false } },
                scheme: "light",
                testID: "contrast-opt-out",
              },
              "OptOut",
            ),
          ),
        );
      });

      const elevated = container.querySelector('[data-testid="contrast-elevated"]');
      const optOut = container.querySelector('[data-testid="contrast-opt-out"]');
      assert.ok(elevated instanceof HTMLElement);
      assert.ok(optOut instanceof HTMLElement);
      assert.equal(elevated.getAttribute("data-vx-contrast"), "high");
      assert.equal(optOut.getAttribute("data-vx-contrast"), "standard");

      act(() => {
        media.setMore(false);
      });
      assert.equal(elevated.getAttribute("data-vx-contrast"), "standard");
    } finally {
      act(() => {
        root.unmount();
      });
      container.remove();
      env.dispose();
    }
  });

  await it("supports injectGlobalCss, styleNonce, setScheme override, and root-only runtime tags", () => {
    const schemeControl: { set: ((next: "system" | "light" | "dark") => void) | null } = {
      set: null,
    };

    function useSchemeController(): ReactElement {
      const ctx = useVolouxContext();
      schemeControl.set = ctx.setScheme;
      return createElement("span", { "data-testid": "active-scheme" }, ctx.scheme);
    }

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: { preset: "elevated" },
          scheme: "light",
          injectGlobalCss: true,
          styleNonce: "nonce-123",
          testID: "root-provider",
        },
        createElement(useSchemeController),
        createElement(
          VolouxProvider,
          { config: { preset: "flat" }, testID: "nested-provider" },
          "Nested",
        ),
      ),
    );

    try {
      const rootEl = tree.getByTestId("root-provider");
      assert.equal(rootEl.querySelectorAll('style[data-vx-runtime="true"]').length, 1);
      assert.equal(rootEl.querySelectorAll('[data-vx-live-announcer="true"]').length, 1);

      const tokenStyle = rootEl.querySelector('style[data-vx-tokens="true"]');
      assert.ok(tokenStyle !== null);
      assert.equal(tokenStyle.getAttribute("nonce"), "nonce-123");

      assert.equal(rootEl.getAttribute("data-vx-scheme"), "light");
      assert.ok(schemeControl.set !== null);
      act(() => {
        schemeControl.set?.("dark");
      });
      assert.equal(rootEl.getAttribute("data-vx-scheme"), "dark");
      assert.equal(tree.getByTestId("active-scheme").textContent, "dark");
    } finally {
      tree.unmount();
    }
  });

  await it("falls back on unusable config values with one console error and warns on out-of-range numbers", () => {
    const errorSpy = mock.method(console, "error", () => {});
    const warnSpy = mock.method(console, "warn", () => {});
    const sink: { current: ReturnType<typeof useVolouxConfig> | null } = { current: null };

    function useReader(): ReactElement {
      sink.current = useVolouxConfig();
      return createElement("span", null, "reader");
    }

    const brokenConfig: Record<string, unknown> = {
      version: "1.0",
      preset: "elevated",
      palette: { brand: "blue", neutral: "#71717A" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 5 },
      color: { semantic: { danger: "crimson" }, scheme: "light" },
      motion: { profile: "zippy" },
      surface: { material: "plasma", elevation: { offsetScale: 1.1 } },
      bogus: true,
    };

    try {
      const tree = DomTestController.renderWeb(
        createElement(VolouxProvider, { config: brokenConfig }, createElement(useReader)),
      );
      try {
        const resolved = sink.current;
        assert.ok(resolved !== null);
        assert.equal(resolved.palette.brand, "#2563EB");
        assert.equal(resolved.palette.neutral, "#71717A");
        assert.equal(
          resolved.motion.profile,
          ConfigController.resolve({ preset: "elevated" }).motion.profile,
        );
        assert.equal(resolved.surface.elevation.offsetScale, 1.1);
        tree.rerender(
          createElement(VolouxProvider, { config: brokenConfig }, createElement(useReader)),
        );
      } finally {
        tree.unmount();
      }
      assert.equal(errorSpy.mock.callCount(), 1);

      const warnTree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { interaction: { gestures: { longPressDelayMs: 40 } } } },
          createElement(useReader),
        ),
      );
      try {
        assert.equal(sink.current?.interaction.gestures.longPressDelayMs, 40);
      } finally {
        warnTree.unmount();
      }
      assert.equal(warnSpy.mock.callCount(), 1);
    } finally {
      errorSpy.mock.restore();
      warnSpy.mock.restore();
    }
  });
});
