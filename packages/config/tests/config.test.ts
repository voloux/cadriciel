import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  generateConfigJsonSchema,
  resolveConfig,
  validPresets,
  validateConfig,
} from "../dist/index.js";

import type { VolouxConfig } from "../dist/index.js";

const MINIMAL_CONFIG: VolouxConfig = {
  version: "1.0",
  preset: "flat",
  palette: { brand: "#2563EB", neutral: "#64748B" },
  typography: { fontFamily: { sans: ["Inter", "system-ui"] }, baseSize: 16 },
  geometry: { spacingUnit: 4, radiusBase: 8 },
};

await describe("@voloux/config", async () => {
  await it("validates and resolves a minimal 5-key configuration", () => {
    const result = validateConfig(MINIMAL_CONFIG);
    assert.equal(result.ok, true);
    assert.equal(result.config.preset, "flat");
    assert.equal(result.config.geometry.touchTargetMin, 44);
    assert.equal(result.config.surface.material, "matte");
  });

  await it("resolves every preset with distinct material physics", () => {
    for (const preset of validPresets) {
      const resolved = resolveConfig({ ...MINIMAL_CONFIG, preset });
      assert.equal(resolved.preset, preset);
      if (preset === "liquid-glass") {
        assert.equal(resolved.surface.material, "liquid-glass");
        assert.ok(resolved.surface.translucency.blur > 0);
      }
      if (preset === "brutalist") {
        assert.equal(resolved.geometry.radiusBase, 0);
        assert.equal(resolved.surface.elevation.model, "hard-offset");
      }
    }
  });

  await it("rejects unknown root keys and invalid bounds", () => {
    const invalid = validateConfig({
      ...MINIMAL_CONFIG,
      bogusKey: true,
      palette: { brand: "not-a-color", neutral: "#64748B" },
    });
    assert.equal(invalid.ok, false);
    assert.ok(invalid.issues.some((issue) => issue.path === "/bogusKey"));
    assert.ok(invalid.issues.some((issue) => issue.path === "/palette/brand"));
  });

  await it("emits a valid JSON Schema Draft 2020-12 definition", () => {
    const schema = generateConfigJsonSchema();
    assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
    assert.equal(schema.additionalProperties, false);
  });

  await it("preserves sibling nested fields when applying partial overrides", () => {
    const baseConfig: VolouxConfig = {
      ...MINIMAL_CONFIG,
      preset: "liquid-glass",
      color: {
        semantic: { accent: "#EC4899", success: "#10B981" },
        canvas: { light: "#FAFAF9", dark: "#09090B" },
      },
      surface: {
        translucency: { opacity: 0.72, blur: 18, saturation: 1.6 },
        border: { width: 2, opacity: 0.25 },
      },
      layout: { zIndex: { modal: 2000, toast: 3000 } },
      defaults: { button: { emphasis: "soft" }, toast: { position: "top-end" } },
    };

    const resolved = resolveConfig(baseConfig, {
      color: { semantic: { accent: "#8B5CF6" } },
      surface: { translucency: { blur: 32 } },
      layout: { zIndex: { toast: 4000 } },
      defaults: { toast: { position: "bottom-center" } },
    });

    assert.equal(resolved.surface.translucency.blur, 32);
    assert.equal(resolved.surface.translucency.opacity, 0.72);
    assert.equal(resolved.surface.translucency.saturation, 1.6);
    assert.equal(resolved.surface.border.width, 2);
    assert.equal(resolved.surface.border.opacity, 0.25);
    assert.equal(resolved.color.semantic.accent, "#8B5CF6");
    assert.equal(resolved.color.semantic.success, "#10B981");
    assert.equal(resolved.color.canvas.light, "#FAFAF9");
    assert.equal(resolved.layout.zIndex.modal, 2000);
    assert.equal(resolved.layout.zIndex.toast, 4000);
    assert.equal(resolved.defaults.button.emphasis, "soft");
    assert.equal(resolved.defaults.toast.position, "bottom-center");
  });
});
