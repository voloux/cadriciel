import assert from "node:assert/strict";
import { describe, it, mock } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";
import { ConfigController } from "@voloux/ui/config";
import { TokenCompilerController } from "@voloux/ui/tokens";

import {
  InteractiveSurface,
  SurfaceRecipeController,
  VolouxProvider,
  useVolouxConfig,
  useVolouxTokens,
} from "../dist/surface/index.web.js";

import type { ReactElement } from "react";

import type { VolouxConfig } from "@voloux/ui/config";

type ResolvedConfig = ReturnType<typeof useVolouxConfig>;
type Tokens = ReturnType<typeof useVolouxTokens>;

const BASE_CONFIG: VolouxConfig = {
  version: "1.0",
  preset: "cyber-neon",
  palette: { brand: "#7C3AED", neutral: "#71717A" },
  typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
  geometry: { spacingUnit: 4, radiusBase: 5 },
};

function isConfigLike(value: unknown): value is VolouxConfig {
  return typeof value === "object" && value !== null;
}

interface ConfigSink {
  readonly read: () => ResolvedConfig | null;
  readonly Reader: () => ReactElement;
}

function createConfigSink(): ConfigSink {
  let latest: ResolvedConfig | null = null;
  return {
    read: () => latest,
    Reader: function ConfigReader(): ReactElement {
      latest = useVolouxConfig();
      return createElement("span", null, "reader");
    },
  };
}

function createTokensReader(sink: Tokens[]): () => ReactElement {
  return function TokensReader(): ReactElement {
    sink.push(useVolouxTokens());
    return createElement("span", null, "tokens");
  };
}

await describe("VolouxProvider configuration resolution", async () => {
  await it("recomputes the scaled radius from the source radiusBase on nested preset switches", () => {
    const sameSink = createConfigSink();
    const switchedSink = createConfigSink();
    const fromSharpSink = createConfigSink();

    const tree = DomTestController.renderWeb(
      createElement(
        "div",
        null,
        createElement(
          VolouxProvider,
          { config: BASE_CONFIG },
          createElement(
            VolouxProvider,
            { config: { layout: { direction: "rtl" } } },
            createElement(sameSink.Reader),
          ),
          createElement(
            VolouxProvider,
            { config: { preset: "claymorphic" } },
            createElement(switchedSink.Reader),
          ),
        ),
        createElement(
          VolouxProvider,
          {
            config: {
              ...BASE_CONFIG,
              preset: "brutalist",
              geometry: { spacingUnit: 4, radiusBase: 6 },
            },
          },
          createElement(
            VolouxProvider,
            { config: { preset: "elevated" } },
            createElement(fromSharpSink.Reader),
          ),
        ),
      ),
    );

    try {
      // cyber-neon multiplies by 0.45: round(5 * 0.45) = 2. Recovering the base from that resolved
      // value (round(2 / 0.45) = 4) used to yield 7 under claymorphic (x1.8) instead of 9.
      assert.equal(sameSink.read()?.geometry.radiusBase, 2);
      assert.equal(switchedSink.read()?.preset, "claymorphic");
      assert.equal(switchedSink.read()?.geometry.radiusBase, 9);
      // brutalist zeroes the radius, which used to discard the configured base entirely.
      assert.equal(fromSharpSink.read()?.preset, "elevated");
      assert.equal(fromSharpSink.read()?.geometry.radiusBase, 6);
    } finally {
      tree.unmount();
    }
  });

  await it("keeps explicit accessibility and behavior preferences across a preset switch", () => {
    const sink = createConfigSink();
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        {
          config: {
            ...BASE_CONFIG,
            preset: "liquid-glass",
            color: { contrast: "standard" },
            surface: { material: "frosted", border: { colorMode: "strong" } },
            motion: { profile: "playful", reducedMotion: "instant", layoutTransitions: false },
            interaction: { press: { effect: "ripple" }, gestures: { pinchZoom: false } },
            defaults: { button: { emphasis: "glass", shape: "pill" } },
          },
        },
        createElement(
          VolouxProvider,
          { config: { preset: "high-contrast" } },
          createElement(sink.Reader),
        ),
      ),
    );

    try {
      const nested = sink.read();
      assert.ok(nested !== null);
      // The new preset owns the look and feel...
      assert.equal(nested.surface.material, "matte");
      assert.equal(
        nested.motion.profile,
        ConfigController.resolve({ ...BASE_CONFIG, preset: "high-contrast" }).motion.profile,
      );
      assert.equal(
        nested.interaction.press.effect,
        ConfigController.resolve({ ...BASE_CONFIG, preset: "high-contrast" }).interaction.press
          .effect,
      );
      assert.equal(
        nested.defaults.button.emphasis,
        ConfigController.resolve({ ...BASE_CONFIG, preset: "high-contrast" }).defaults.button
          .emphasis,
      );
      // ...while explicit brand identity and user preferences keep flowing down.
      assert.equal(nested.color.contrast, "standard");
      assert.equal(nested.surface.border.colorMode, "strong");
      assert.equal(nested.motion.reducedMotion, "instant");
      assert.equal(nested.motion.layoutTransitions, false);
      assert.equal(nested.interaction.gestures.pinchZoom, false);
      assert.equal(nested.defaults.button.shape, "pill");
    } finally {
      tree.unmount();
    }
  });

  await it("ignores unusable config values with one console error instead of throwing", () => {
    const errorSpy = mock.method(console, "error", () => {});
    const sink = createConfigSink();
    const brokenConfig: unknown = {
      ...BASE_CONFIG,
      preset: "elevated",
      palette: { brand: "blue", neutral: "#71717A" },
      color: { semantic: { danger: "crimson" }, scheme: "light" },
      motion: { profile: "zippy", springs: { micro: { stiffness: 300 } } },
      surface: { material: "plasma", elevation: { intensity: "high", offsetScale: 1.1 } },
      bogus: true,
    };
    assert.ok(isConfigLike(brokenConfig));

    try {
      const tree = DomTestController.renderWeb(
        createElement(VolouxProvider, { config: brokenConfig }, createElement(sink.Reader)),
      );
      try {
        const resolved = sink.read();
        assert.ok(resolved !== null);
        assert.equal(resolved.preset, "elevated");
        // Invalid values fall back to the provider defaults...
        assert.equal(resolved.palette.brand, "#2563EB");
        assert.equal(resolved.color.semantic.danger, undefined);
        assert.equal(
          resolved.motion.profile,
          ConfigController.resolve({ ...BASE_CONFIG, preset: "elevated" }).motion.profile,
        );
        assert.equal(resolved.surface.material, "paper");
        // ...while valid siblings in the same config are still applied.
        assert.equal(resolved.palette.neutral, "#71717A");
        assert.equal(resolved.color.scheme, "light");
        assert.equal(resolved.surface.elevation.offsetScale, 1.1);
        assert.equal(resolved.geometry.radiusBase, 5);

        tree.rerender(
          createElement(VolouxProvider, { config: brokenConfig }, createElement(sink.Reader)),
        );
      } finally {
        tree.unmount();
      }
      assert.equal(errorSpy.mock.callCount(), 1);
      const message = String(errorSpy.mock.calls[0]?.arguments[0]);
      assert.ok(message.includes("/palette/brand"));
      assert.ok(message.includes("/color/semantic/danger"));
      assert.ok(message.includes("/motion/profile"));
      assert.ok(message.includes("/motion/springs/micro/damping"));
      assert.ok(message.includes("/surface/material"));
      assert.ok(message.includes("/bogus"));
    } finally {
      errorSpy.mock.restore();
    }
  });

  await it("still applies out-of-range numbers, with a warning", () => {
    const warnSpy = mock.method(console, "warn", () => {});
    const sink = createConfigSink();
    try {
      const tree = DomTestController.renderWeb(
        createElement(
          VolouxProvider,
          { config: { interaction: { gestures: { longPressDelayMs: 40 } } } },
          createElement(sink.Reader),
        ),
      );
      try {
        assert.equal(sink.read()?.interaction.gestures.longPressDelayMs, 40);
      } finally {
        tree.unmount();
      }
      assert.equal(warnSpy.mock.callCount(), 1);
      assert.ok(
        String(warnSpy.mock.calls[0]?.arguments[0]).includes(
          "/interaction/gestures/longPressDelayMs",
        ),
      );
    } finally {
      warnSpy.mock.restore();
    }
  });

  await it("does not recompile tokens for structurally equal inline configs or config-less nested providers", () => {
    const rootTokens: Tokens[] = [];
    const nestedTokens: Tokens[] = [];
    const RootReader = createTokensReader(rootTokens);
    const NestedReader = createTokensReader(nestedTokens);

    function renderTree(label: string): ReactElement {
      return createElement(
        VolouxProvider,
        // A fresh object literal on every render, as in `config={{ preset: "soft" }}`.
        { config: { preset: "soft", palette: { brand: "#0EA5E9" } } },
        createElement(RootReader),
        createElement(
          VolouxProvider,
          { scheme: "dark" },
          createElement(NestedReader),
          createElement("span", null, label),
        ),
      );
    }

    const tree = DomTestController.renderWeb(renderTree("first"));
    try {
      tree.rerender(renderTree("second"));
      assert.ok(rootTokens.length >= 2);
      assert.ok(rootTokens.every((tokens) => tokens === rootTokens[0]));
      assert.ok(nestedTokens.length >= 2);
      assert.ok(nestedTokens.every((tokens) => tokens === rootTokens[0]));
      // Global runtime rules are emitted once by the root-most provider only.
      assert.equal(tree.queryAll('style[data-vx-runtime="true"]').length, 1);
    } finally {
      tree.unmount();
    }
  });

  await it("applies the scheme foreground and brand accent color to the provider root", () => {
    const tokens = TokenCompilerController.compile(ConfigController.resolve(BASE_CONFIG));
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: BASE_CONFIG, scheme: "dark", testID: "themed-root" },
        "plain text",
      ),
    );
    try {
      const style = tree.getByTestId("themed-root").getAttribute("style") ?? "";
      assert.ok(style.includes(`color: ${tokens.dark.foreground}`));
      assert.ok(style.includes(`accent-color: ${tokens.dark.ramps.brand.step9}`));
    } finally {
      tree.unmount();
    }
  });

  await it("keeps a loading InteractiveSurface focusable while blocking activation", () => {
    let pressCount = 0;
    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: BASE_CONFIG },
        createElement(
          InteractiveSurface,
          {
            loading: true,
            testID: "loading-surface",
            onPress: () => {
              pressCount += 1;
            },
          },
          "Saving",
        ),
        createElement(InteractiveSurface, { disabled: true, testID: "disabled-surface" }, "Off"),
      ),
    );

    try {
      const loading = tree.getByTestId("loading-surface");
      assert.equal(loading.hasAttribute("disabled"), false);
      assert.equal(loading.getAttribute("aria-disabled"), "true");
      assert.equal(loading.getAttribute("aria-busy"), "true");
      assert.equal(loading.getAttribute("data-vx-state"), "loading");
      loading.click();
      assert.equal(pressCount, 0);

      const disabled = tree.getByTestId("disabled-surface");
      assert.equal(disabled.hasAttribute("disabled"), true);
      assert.equal(disabled.getAttribute("aria-disabled"), "true");
    } finally {
      tree.unmount();
    }
  });

  await it("tints light layered shadows with the foreground color when shadowTint is foreground", () => {
    const baseConfig: VolouxConfig = {
      ...BASE_CONFIG,
      preset: "elevated",
      color: { foreground: { light: "#3B0764" } },
    };
    const coords = {
      tier: "raised",
      emphasis: "soft",
      tone: "neutral",
      state: "rest",
      scheme: "light",
    } as const;
    const neutral = SurfaceRecipeController.resolve(
      TokenCompilerController.compile(ConfigController.resolve(baseConfig)),
      coords,
    );
    const foreground = SurfaceRecipeController.resolve(
      TokenCompilerController.compile(
        ConfigController.resolve({
          ...baseConfig,
          surface: { elevation: { shadowTint: "foreground" } },
        }),
      ),
      coords,
    );
    assert.ok(neutral.boxShadow.includes("rgba(15, 23, 42,"));
    assert.equal(foreground.boxShadow.includes("rgba(15, 23, 42,"), false);
    assert.notEqual(foreground.boxShadow, neutral.boxShadow);
  });
});
