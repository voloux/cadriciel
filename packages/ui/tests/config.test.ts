import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  generateConfigJsonSchema,
  resolveConfig,
  validPresets,
  validateConfig,
} from "../dist/config/index.js";

import type { VolouxConfig } from "../dist/config/index.js";

const MINIMAL_CONFIG: VolouxConfig = {
  version: "1.0",
  preset: "flat",
  palette: { brand: "#2563EB", neutral: "#64748B" },
  typography: { fontFamily: { sans: ["Inter", "system-ui"] }, baseSize: 16 },
  geometry: { spacingUnit: 4, radiusBase: 8 },
};

await describe("@voloux/ui/config", async () => {
  await it("validates and resolves a minimal 5-key configuration", () => {
    const result = validateConfig(MINIMAL_CONFIG);
    assert.equal(result.ok, true);
    assert.equal(result.config.preset, "flat");
    assert.equal(result.config.geometry.touchTargetMin, 44);
    assert.equal(result.config.surface.material, "matte");
  });

  await it("resolves every preset with distinct material physics", () => {
    assert.equal(validPresets.length, 16);
    for (const preset of validPresets) {
      const resolved = resolveConfig({ ...MINIMAL_CONFIG, preset });
      assert.equal(resolved.preset, preset);
      if (preset === "liquid-glass") {
        assert.equal(resolved.surface.material, "liquid-glass");
        assert.ok(resolved.surface.translucency.blur > 0);
      }
      if (preset === "brutalist") {
        assert.equal(resolved.geometry.radiusBase, 0);
        assert.equal(resolved.geometry.borderRadiusCap, 0);
        assert.equal(resolved.icons.strokeWidth, 2.25);
        assert.equal(resolved.icons.lineCap, "square");
        assert.equal(resolved.surface.elevation.model, "hard-offset");
      }
      if (preset === "claymorphic") {
        assert.equal(resolved.surface.material, "clay");
        assert.equal(resolved.surface.elevation.model, "clay-puff");
        assert.ok(resolved.geometry.radiusBase > MINIMAL_CONFIG.geometry.radiusBase);
      }
      if (preset === "neo-brutalist") {
        assert.equal(resolved.surface.elevation.model, "hard-offset");
        assert.ok(resolved.geometry.radiusBase > 0);
      }
      if (preset === "bento") {
        assert.equal(resolved.surface.border.style, "top-highlight");
      }
      if (preset === "frosted-acrylic") {
        assert.equal(resolved.surface.material, "frosted");
        assert.ok(resolved.surface.translucency.blur > 0);
      }
      if (preset === "skeuomorphic") {
        assert.equal(resolved.surface.border.style, "bevel");
        assert.equal(resolved.surface.elevation.model, "bevel-tactile");
      }
      if (preset === "cyber-neon") {
        assert.equal(resolved.surface.border.style, "neon-edge");
        assert.equal(resolved.surface.elevation.model, "neon-glow");
      }
      if (preset === "editorial") {
        assert.equal(resolved.surface.material, "paper");
        assert.equal(resolved.surface.elevation.model, "none");
        assert.equal(resolved.icons.strokeWidth, 1.4);
        assert.equal(resolved.icons.lineCap, "round");
        assert.equal(resolved.typography.roles.body, "serif");
        assert.equal(resolved.typography.roles.heading, "serif");
        assert.equal(resolved.typography.roles.ui, "sans");
        assert.equal(resolved.typography.scaleRatio, 1.25);
        assert.equal(resolved.typography.lineHeightScale, 1.55);
        assert.equal(resolved.typography.fontFamily.serif[0], "Newsreader");
      }
      if (preset === "terminal") {
        assert.equal(resolved.surface.material, "crt-matte");
        assert.equal(resolved.color.contrast, "standard");
        assert.equal(resolved.geometry.borderRadiusCap, 3);
        assert.equal(resolved.icons.strokeWidth, 1.65);
        assert.equal(resolved.icons.lineCap, "square");
        assert.equal(resolved.typography.roles.body, "mono");
        assert.equal(resolved.typography.roles.heading, "mono");
        assert.equal(resolved.typography.roles.ui, "mono");
        assert.equal(resolved.typography.scaleRatio, 1.125);
        assert.equal(resolved.typography.fontFamily.mono[0], "JetBrains Mono");
      }
    }
  });

  await it("rejects unknown root keys, invalid bounds, and invalid surface enums", () => {
    const invalid = validateConfig({
      ...MINIMAL_CONFIG,
      bogusKey: true,
      palette: { brand: "not-a-color", neutral: "#64748B" },
      surface: {
        material: "plasma",
        border: { style: "dashed-neon" },
        elevation: { model: "floating-cloud" },
      },
    });
    assert.equal(invalid.ok, false);
    assert.ok(invalid.issues.some((issue) => issue.path === "/bogusKey"));
    assert.ok(invalid.issues.some((issue) => issue.path === "/palette/brand"));
    assert.ok(invalid.issues.some((issue) => issue.path === "/surface/material"));
    assert.ok(invalid.issues.some((issue) => issue.path === "/surface/border/style"));
    assert.ok(invalid.issues.some((issue) => issue.path === "/surface/elevation/model"));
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

  await it("resolves default interaction gestures, dragAndDrop, resizing, and scrubbing sub-axes", () => {
    const resolved = resolveConfig(MINIMAL_CONFIG);
    assert.deepEqual(resolved.interaction.gestures, {
      enabled: true,
      swipeThresholdPx: 48,
      swipeVelocityPxPerSec: 520,
      longPressDelayMs: 480,
      doubleTapWindowMs: 300,
      pinchZoom: true,
      rubberBand: true,
      pullToRefresh: true,
    });
    assert.deepEqual(resolved.interaction.dragAndDrop, {
      enabled: true,
      activationDistancePx: 6,
      touchLongPressToDrag: true,
      dropPreviewStyle: "line",
      autoScrollEdgePx: 48,
    });
    assert.deepEqual(resolved.interaction.resizing, {
      enabled: true,
      handleHitWidthPx: 10,
      snapToGridPx: 0,
      doubleClickReset: true,
      showDimensionHud: true,
    });
    assert.deepEqual(resolved.interaction.scrubbing, {
      enabled: true,
      sensitivity: 1,
      fineMultiplier: 0.1,
      coarseMultiplier: 10,
      holdRepeatDelayMs: 380,
      holdRepeatIntervalMs: 75,
    });

    const overridden = resolveConfig(
      {
        ...MINIMAL_CONFIG,
        interaction: {
          gestures: { swipeThresholdPx: 64, pinchZoom: false },
          dragAndDrop: { dropPreviewStyle: "ghost", autoScrollEdgePx: 60 },
          resizing: { snapToGridPx: 8, showDimensionHud: false },
          scrubbing: { sensitivity: 2, holdRepeatIntervalMs: 50 },
        },
      },
      {
        interaction: {
          gestures: { doubleTapWindowMs: 250 },
          dragAndDrop: { activationDistancePx: 10 },
          resizing: { handleHitWidthPx: 14 },
          scrubbing: { fineMultiplier: 0.25 },
        },
      },
    );
    assert.equal(overridden.interaction.gestures.swipeThresholdPx, 64);
    assert.equal(overridden.interaction.gestures.pinchZoom, false);
    assert.equal(overridden.interaction.gestures.doubleTapWindowMs, 250);
    assert.equal(overridden.interaction.dragAndDrop.dropPreviewStyle, "ghost");
    assert.equal(overridden.interaction.dragAndDrop.activationDistancePx, 10);
    assert.equal(overridden.interaction.resizing.snapToGridPx, 8);
    assert.equal(overridden.interaction.resizing.handleHitWidthPx, 14);
    assert.equal(overridden.interaction.scrubbing.sensitivity, 2);
    assert.equal(overridden.interaction.scrubbing.fineMultiplier, 0.25);
  });

  await it("validates interaction sub-axis numeric bounds and dropPreviewStyle enum", () => {
    const valid = validateConfig({
      ...MINIMAL_CONFIG,
      interaction: {
        gestures: {
          swipeThresholdPx: 16,
          swipeVelocityPxPerSec: 2000,
          longPressDelayMs: 200,
          doubleTapWindowMs: 600,
        },
        dragAndDrop: { activationDistancePx: 0, autoScrollEdgePx: 160, dropPreviewStyle: "slot" },
        resizing: { handleHitWidthPx: 24, snapToGridPx: 64 },
        scrubbing: {
          sensitivity: 4,
          fineMultiplier: 0.01,
          coarseMultiplier: 100,
          holdRepeatDelayMs: 150,
          holdRepeatIntervalMs: 300,
        },
      },
    });
    assert.equal(valid.ok, true);

    const invalid = validateConfig({
      ...MINIMAL_CONFIG,
      interaction: {
        gestures: {
          swipeThresholdPx: 8,
          swipeVelocityPxPerSec: 50,
          longPressDelayMs: 50,
          doubleTapWindowMs: 900,
        },
        dragAndDrop: {
          activationDistancePx: 64,
          autoScrollEdgePx: 200,
          dropPreviewStyle: "underline",
        },
        resizing: { handleHitWidthPx: 2, snapToGridPx: 128 },
        scrubbing: {
          sensitivity: 10,
          fineMultiplier: 2,
          coarseMultiplier: 0.5,
          holdRepeatDelayMs: 1200,
          holdRepeatIntervalMs: 10,
        },
      },
    });
    assert.equal(invalid.ok, false);
    const paths = new Set(invalid.issues.map((issue) => issue.path));
    assert.ok(paths.has("/interaction/gestures/swipeThresholdPx"));
    assert.ok(paths.has("/interaction/gestures/swipeVelocityPxPerSec"));
    assert.ok(paths.has("/interaction/gestures/longPressDelayMs"));
    assert.ok(paths.has("/interaction/gestures/doubleTapWindowMs"));
    assert.ok(paths.has("/interaction/dragAndDrop/activationDistancePx"));
    assert.ok(paths.has("/interaction/dragAndDrop/autoScrollEdgePx"));
    assert.ok(paths.has("/interaction/dragAndDrop/dropPreviewStyle"));
    assert.ok(paths.has("/interaction/resizing/handleHitWidthPx"));
    assert.ok(paths.has("/interaction/resizing/snapToGridPx"));
    assert.ok(paths.has("/interaction/scrubbing/sensitivity"));
    assert.ok(paths.has("/interaction/scrubbing/fineMultiplier"));
    assert.ok(paths.has("/interaction/scrubbing/coarseMultiplier"));
    assert.ok(paths.has("/interaction/scrubbing/holdRepeatDelayMs"));
    assert.ok(paths.has("/interaction/scrubbing/holdRepeatIntervalMs"));

    const schema = generateConfigJsonSchema();
    const properties = schema.properties;
    assert.ok(typeof properties === "object" && properties !== null && "interaction" in properties);
    const interactionSchema = Reflect.get(properties, "interaction");
    assert.ok(
      typeof interactionSchema === "object" &&
        interactionSchema !== null &&
        "properties" in interactionSchema,
    );
    const interactionProps = Reflect.get(interactionSchema, "properties");
    assert.ok(typeof interactionProps === "object" && interactionProps !== null);
    assert.ok("gestures" in interactionProps);
    assert.ok("dragAndDrop" in interactionProps);
    assert.ok("resizing" in interactionProps);
    assert.ok("scrubbing" in interactionProps);
  });
});
