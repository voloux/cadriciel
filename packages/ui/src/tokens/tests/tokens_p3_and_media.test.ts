import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { ConfigController, validPresets } from "../../../dist/config/index.js";
import {
  ConcentricRadiusContext,
  useConcentricRadius,
  VolouxProvider,
} from "../../../dist/surface/index.web.js";
import {
  ContrastAuditController,
  RuntimeCssView,
  TokenCompilerController,
  WebCssView,
} from "../../../dist/tokens/index.js";

await describe("3.6 Design Tokens, OKLCH Wide-Gamut P3, Cascade Layers, Concentric Radii, and 16-Preset Contrast Audit", async () => {
  await it("emits OKLCH and Display-P3 tokens inside named @layer blocks with @supports progressive enhancement", () => {
    const config = ConfigController.resolve({ preset: "elevated" });
    const tokens = TokenCompilerController.compile(config);
    const webCss = new WebCssView().render(tokens);
    const runtimeCss = RuntimeCssView.render();

    assert.ok(webCss.includes("@layer voloux.tokens"));
    assert.ok(webCss.includes("oklch("));
    assert.ok(webCss.includes("color-gamut: p3"));
    assert.ok(webCss.includes("@layer voloux"));
    assert.ok(runtimeCss.includes("@supports (interpolate-size: allow-keywords)"));
    assert.ok(runtimeCss.includes("@supports (field-sizing: content)"));
    assert.ok(runtimeCss.includes("@supports (anchor-name: --vx-a)"));
    assert.ok(runtimeCss.includes("@supports (appearance: base-select)"));
  });

  await it("computes hue-tinted surface neutrals rather than flat achromatic grays when tinted", () => {
    const config = ConfigController.resolve({
      preset: "elevated",
      color: { brand: { light: "#2563eb", dark: "#60a5fa" }, hueTintedNeutrals: true },
    });
    const tokens = TokenCompilerController.compile(config);
    assert.notEqual(tokens.light.canvas, tokens.light.surface);
    assert.notEqual(tokens.dark.canvas, tokens.dark.surface);
    assert.ok(tokens.light.borderSubtle.length > 0);
    assert.ok(tokens.dark.borderSubtle.length > 0);
  });

  await it("propagates concentric inner corner radius using r_inner = max(floor, r_outer - p)", () => {
    let computed: number | null = null;
    function useInnerProbe() {
      computed = useConcentricRadius(8);
      return createElement("div", { "data-radius": String(computed ?? "") });
    }

    const tree = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", geometryScale: { concentricRadiusFloor: 4 } } },
        createElement(
          ConcentricRadiusContext.Provider,
          { value: 20 },
          createElement(useInnerProbe),
        ),
      ),
    );

    try {
      assert.equal(computed, 12);
    } finally {
      tree.unmount();
    }

    let floored: number | null = null;
    function useFloorProbe() {
      floored = useConcentricRadius(10);
      return createElement("div");
    }

    const tree2 = DomTestController.renderWeb(
      createElement(
        VolouxProvider,
        { config: { preset: "elevated", geometryScale: { concentricRadiusFloor: 4 } } },
        createElement(
          ConcentricRadiusContext.Provider,
          { value: 12 },
          createElement(useFloorProbe),
        ),
      ),
    );
    try {
      assert.equal(floored, 4);
    } finally {
      tree2.unmount();
    }
  });

  await it("passes automated WCAG 2.2 AA & APCA contrast checks across all 16 visual presets in light and dark modes", () => {
    assert.equal(validPresets.length, 16);
    for (const preset of validPresets) {
      const config = ConfigController.resolve({ preset });
      const tokens = TokenCompilerController.compile(config);
      const entries = ContrastAuditController.audit(tokens);
      assert.ok(entries.length > 0, `Preset "${preset}" produced no contrast audit entries`);
      const failures = entries.filter((entry) => !entry.passed);
      assert.equal(
        failures.length,
        0,
        `Preset "${preset}" failed contrast audit on: ${failures.map((f) => `${f.scheme}:${f.pair}(wcag=${f.wcagRatio.toFixed(2)})`).join(", ")}`,
      );
    }
  });
});
