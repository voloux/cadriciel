import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ConfigController, validPresets } from "../../../dist/config/index.js";

import type { VolouxConfig } from "../../../dist/config/index.js";

const MINIMAL_CONFIG: VolouxConfig = {
  version: "1.0",
  preset: "flat",
  palette: { brand: "#2563EB", neutral: "#64748B" },
  typography: { fontFamily: { sans: ["Inter", "system-ui"] }, baseSize: 16 },
  geometry: { spacingUnit: 4, radiusBase: 8 },
};

function getObjectProperty(obj: object, key: string): object {
  const value: unknown = Reflect.get(obj, key);
  assert.ok(typeof value === "object" && value !== null);
  return value;
}

await describe("@voloux/ui/config", async () => {
  await it("validates and resolves a minimal 5-key configuration", () => {
    const result = ConfigController.validate(MINIMAL_CONFIG);
    assert.equal(result.ok, true);
    assert.equal(result.config.preset, "flat");
    assert.equal(result.config.geometry.touchTargetMin, 44);
    assert.equal(result.config.surface.material, "matte");
  });

  await it("resolves every preset with distinct material physics", () => {
    assert.equal(validPresets.length, 16);
    for (const preset of validPresets) {
      const resolved = ConfigController.resolve({ ...MINIMAL_CONFIG, preset });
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
        assert.equal(resolved.typography.roles.quote, "serif");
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
        assert.equal(resolved.typography.roles.quote, "mono");
        assert.equal(resolved.typography.scaleRatio, 1.125);
        assert.equal(resolved.typography.fontFamily.mono[0], "JetBrains Mono");
      }
    }
  });

  await it("rejects unknown root keys, invalid bounds, and invalid surface enums", () => {
    const invalid = ConfigController.validate({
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
    const schema = ConfigController.generateJsonSchema();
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

    const resolved = ConfigController.resolve(baseConfig, {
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
    const resolved = ConfigController.resolve(MINIMAL_CONFIG);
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

    const overridden = ConfigController.resolve(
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
    const valid = ConfigController.validate({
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

    const invalid = ConfigController.validate({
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

    const schema = ConfigController.generateJsonSchema();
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

  await it("resolves 16-brand color, surface, typographyScale, and component defaults extensions", () => {
    const baseResolved = ConfigController.resolve(MINIMAL_CONFIG);
    assert.equal(baseResolved.color.preserveBrandSeed, false);
    assert.equal(baseResolved.color.brand.light, undefined);
    assert.equal(baseResolved.color.surface.dark, undefined);
    assert.equal(baseResolved.color.surfaceRecessed.dark, undefined);
    assert.equal(baseResolved.color.foreground.light, undefined);
    assert.equal(baseResolved.color.border.dark, undefined);
    assert.equal(baseResolved.color.borderStrong.dark, undefined);
    assert.equal(baseResolved.surface.border.colorMode, "subtle");
    assert.equal(baseResolved.surface.elevation.shadowTint, "neutral");
    assert.equal(baseResolved.typography.headingLetterSpacing, undefined);
    assert.equal(baseResolved.typography.headingTransform, "none");
    assert.equal(baseResolved.typography.uiTransform, "none");
    assert.equal(baseResolved.typography.overlineTransform, "uppercase");
    assert.deepEqual(baseResolved.defaults.button, {
      emphasis: "solid",
      shape: "rounded",
      fontWeight: "semibold",
      textTransform: "none",
    });
    assert.deepEqual(baseResolved.defaults.input, {
      emphasis: "outline",
      shape: "rounded",
      borderless: false,
      fill: "recessed",
    });
    assert.deepEqual(baseResolved.defaults.card, {
      emphasis: "soft",
      tier: "raised",
      radius: "lg",
    });
    assert.deepEqual(baseResolved.defaults.badge, {
      emphasis: "solid",
      shape: "pill",
      textTransform: "none",
    });
    assert.deepEqual(baseResolved.defaults.tabs, { variant: "underline" });
    assert.deepEqual(baseResolved.defaults.avatar, { shape: "circle" });

    for (const preset of validPresets) {
      const resolved = ConfigController.resolve({ ...MINIMAL_CONFIG, preset });
      const expectedColorMode =
        preset === "brutalist" || preset === "neo-brutalist" || preset === "high-contrast"
          ? "foreground"
          : "subtle";
      assert.equal(resolved.surface.border.colorMode, expectedColorMode);
      let expectedShadowTint = "neutral";
      if (preset === "neo-brutalist") {
        expectedShadowTint = "tone";
      } else if (preset === "brutalist") {
        expectedShadowTint = "foreground";
      }
      assert.equal(resolved.surface.elevation.shadowTint, expectedShadowTint);
    }

    const brandResolved = ConfigController.resolve(
      {
        ...MINIMAL_CONFIG,
        color: {
          brand: { light: "#171717", dark: "#FFFFFF" },
          surface: { light: "#FFFFFF", dark: "#111111" },
          surfaceRecessed: { light: "#F5F5F5", dark: "#0A0A0A" },
          foreground: { light: "#0A0A0A", dark: "#EDEDED" },
          border: { light: "#E5E5E5", dark: "#262626" },
          preserveBrandSeed: true,
        },
        surface: {
          border: { colorMode: "strong" },
          elevation: { model: "bottom-lip", shadowTint: "brand" },
        },
        typographyScale: {
          roles: { body: "sans", heading: "display", ui: "mono", quote: "sans" },
          headingLetterSpacing: -0.04,
          headingTransform: "uppercase",
          uiTransform: "uppercase",
          overlineTransform: "none",
        },
        defaults: {
          button: { shape: "pill", fontWeight: "bold", textTransform: "uppercase" },
          input: { shape: "sharp" },
          card: { emphasis: "outline", tier: "base", radius: "sm" },
          badge: { emphasis: "soft", shape: "rounded", textTransform: "uppercase" },
          tabs: { variant: "segmented" },
          avatar: { shape: "square" },
        },
      },
      { color: { brand: { dark: "#FAFAFA" } }, defaults: { button: { fontWeight: "medium" } } },
    );

    assert.equal(brandResolved.color.brand.light, "#171717");
    assert.equal(brandResolved.color.brand.dark, "#FAFAFA");
    assert.equal(brandResolved.color.surface.dark, "#111111");
    assert.equal(brandResolved.color.surfaceRecessed.dark, "#0A0A0A");
    assert.equal(brandResolved.color.foreground.dark, "#EDEDED");
    assert.equal(brandResolved.color.border.dark, "#262626");
    assert.equal(brandResolved.color.preserveBrandSeed, true);
    assert.equal(brandResolved.surface.border.colorMode, "strong");
    assert.equal(brandResolved.surface.elevation.model, "bottom-lip");
    assert.equal(brandResolved.surface.elevation.shadowTint, "brand");
    assert.deepEqual(brandResolved.typography.roles, {
      body: "sans",
      heading: "display",
      ui: "mono",
      quote: "sans",
    });
    assert.equal(brandResolved.typography.headingLetterSpacing, -0.04);
    assert.equal(brandResolved.typography.headingTransform, "uppercase");
    assert.equal(brandResolved.typography.uiTransform, "uppercase");
    assert.equal(brandResolved.typography.overlineTransform, "none");
    assert.equal(brandResolved.defaults.button.shape, "pill");
    assert.equal(brandResolved.defaults.button.fontWeight, "medium");
    assert.equal(brandResolved.defaults.button.textTransform, "uppercase");
    assert.equal(brandResolved.defaults.input.shape, "sharp");
    assert.deepEqual(brandResolved.defaults.card, {
      emphasis: "outline",
      tier: "base",
      radius: "sm",
    });
    assert.deepEqual(brandResolved.defaults.badge, {
      emphasis: "soft",
      shape: "rounded",
      textTransform: "uppercase",
    });
    assert.deepEqual(brandResolved.defaults.tabs, { variant: "segmented" });
    assert.deepEqual(brandResolved.defaults.avatar, { shape: "square" });
  });

  await it("validates new color, surface, typographyScale, defaults fields and emits them in JSON Schema", () => {
    const valid = ConfigController.validate({
      ...MINIMAL_CONFIG,
      color: {
        brand: { light: "#171717", dark: "#FFFFFF" },
        surface: { light: "#FFFFFF", dark: "#111111" },
        surfaceRecessed: { light: "#F5F5F5", dark: "#0A0A0A" },
        foreground: { light: "#111111", dark: "#EDEDED" },
        border: { light: "#E5E5E5", dark: "#262626" },
        preserveBrandSeed: true,
      },
      surface: {
        border: { colorMode: "tone" },
        elevation: { model: "bottom-lip", shadowTint: "brand" },
      },
      typographyScale: {
        roles: { body: "display", heading: "serif", ui: "mono", quote: "display" },
        headingLetterSpacing: -0.05,
        headingTransform: "uppercase",
        uiTransform: "none",
      },
      defaults: {
        button: { shape: "pill", fontWeight: "bold", textTransform: "uppercase" },
        input: { shape: "pill" },
        card: { emphasis: "glass", tier: "recessed", radius: "none" },
        badge: { emphasis: "outline", shape: "sharp", textTransform: "uppercase" },
        tabs: { variant: "glass" },
        avatar: { shape: "rounded" },
      },
    });
    assert.equal(valid.ok, true);

    const invalid = ConfigController.validate({
      ...MINIMAL_CONFIG,
      color: {
        brand: { light: "nope", dark: "#FFFFFF" },
        surface: { dark: "bad" },
        surfaceRecessed: { light: "bad" },
        foreground: { dark: "bad" },
        border: { light: "bad" },
        preserveBrandSeed: "yes",
      },
      surface: { border: { colorMode: "rainbow" }, elevation: { shadowTint: "neon" } },
      typographyScale: {
        roles: { body: "comic", heading: "brush", ui: "script", quote: "fancy" },
        headingLetterSpacing: 0.5,
        headingTransform: "capitalize",
        uiTransform: "lowercase",
      },
      defaults: {
        button: { shape: "oval", fontWeight: "thin", textTransform: "capitalize" },
        input: { shape: "hexagon" },
        card: { emphasis: "solid", tier: "overlay", radius: "huge" },
        badge: { emphasis: "ghost", shape: "diamond", textTransform: "lowercase" },
        tabs: { variant: "box" },
        avatar: { shape: "triangle" },
      },
    });
    assert.equal(invalid.ok, false);
    const paths = new Set(invalid.issues.map((issue) => issue.path));
    assert.ok(paths.has("/color/brand/light"));
    assert.ok(paths.has("/color/surface/dark"));
    assert.ok(paths.has("/color/surfaceRecessed/light"));
    assert.ok(paths.has("/color/foreground/dark"));
    assert.ok(paths.has("/color/border/light"));
    assert.ok(paths.has("/color/preserveBrandSeed"));
    assert.ok(paths.has("/surface/border/colorMode"));
    assert.ok(paths.has("/surface/elevation/shadowTint"));
    assert.ok(paths.has("/typographyScale/roles/body"));
    assert.ok(paths.has("/typographyScale/roles/heading"));
    assert.ok(paths.has("/typographyScale/roles/ui"));
    assert.ok(paths.has("/typographyScale/roles/quote"));
    assert.ok(paths.has("/typographyScale/headingLetterSpacing"));
    assert.ok(paths.has("/typographyScale/headingTransform"));
    assert.ok(paths.has("/typographyScale/uiTransform"));
    assert.ok(paths.has("/defaults/button/shape"));
    assert.ok(paths.has("/defaults/button/fontWeight"));
    assert.ok(paths.has("/defaults/button/textTransform"));
    assert.ok(paths.has("/defaults/input/shape"));
    assert.ok(paths.has("/defaults/card/emphasis"));
    assert.ok(paths.has("/defaults/card/tier"));
    assert.ok(paths.has("/defaults/card/radius"));
    assert.ok(paths.has("/defaults/badge/emphasis"));
    assert.ok(paths.has("/defaults/badge/shape"));
    assert.ok(paths.has("/defaults/badge/textTransform"));
    assert.ok(paths.has("/defaults/tabs/variant"));
    assert.ok(paths.has("/defaults/avatar/shape"));

    const schema = ConfigController.generateJsonSchema();
    const schemaJson = JSON.stringify(schema);
    assert.ok(schemaJson.includes('"bottom-lip"'));
    assert.ok(schemaJson.includes('"preserveBrandSeed"'));
    assert.ok(schemaJson.includes('"colorMode"'));
    assert.ok(schemaJson.includes('"shadowTint"'));
    assert.ok(schemaJson.includes('"headingLetterSpacing"'));
    assert.ok(schemaJson.includes('"surfaceRecessed"'));
  });

  await it("validates, resolves, and emits JSON Schema for foregroundMuted, radiusMultiplier, switch.shape, and input.borderless", () => {
    const baseResolved = ConfigController.resolve(MINIMAL_CONFIG);
    assert.equal(baseResolved.color.foregroundMuted.light, undefined);
    assert.equal(baseResolved.color.foregroundMuted.dark, undefined);
    assert.equal(baseResolved.geometry.radiusMultiplier, 0.8);
    assert.equal(baseResolved.geometry.radiusBase, 6);
    assert.deepEqual(baseResolved.defaults.switch, { shape: "pill" });
    assert.equal(baseResolved.defaults.input.borderless, false);

    const customResolved = ConfigController.resolve(
      {
        ...MINIMAL_CONFIG,
        color: { foregroundMuted: { light: "#52525B", dark: "#A1A1AA" } },
        geometryScale: { radiusMultiplier: 1.5 },
        defaults: { input: { borderless: true }, switch: { shape: "rounded" } },
      },
      { color: { foregroundMuted: { dark: "#9CA3AF" } }, defaults: { switch: { shape: "sharp" } } },
    );
    assert.equal(customResolved.color.foregroundMuted.light, "#52525B");
    assert.equal(customResolved.color.foregroundMuted.dark, "#9CA3AF");
    assert.equal(customResolved.geometry.radiusMultiplier, 1.5);
    assert.equal(customResolved.geometry.radiusBase, 12);
    assert.equal(customResolved.defaults.input.borderless, true);
    assert.equal(customResolved.defaults.switch.shape, "sharp");

    const zeroRadiusResolved = ConfigController.resolve({
      ...MINIMAL_CONFIG,
      geometryScale: { radiusMultiplier: 0 },
    });
    assert.equal(zeroRadiusResolved.geometry.radiusMultiplier, 0);
    assert.equal(zeroRadiusResolved.geometry.radiusBase, 0);

    const validBoundaryMin = ConfigController.validate({
      ...MINIMAL_CONFIG,
      color: { foregroundMuted: { light: "#52525B", dark: "#A1A1AA" } },
      geometryScale: { radiusMultiplier: 0 },
      defaults: { input: { borderless: true }, switch: { shape: "sharp" } },
    });
    assert.equal(validBoundaryMin.ok, true);

    const validBoundaryMax = ConfigController.validate({
      ...MINIMAL_CONFIG,
      geometryScale: { radiusMultiplier: 3 },
      defaults: { input: { borderless: false }, switch: { shape: "rounded" } },
    });
    assert.equal(validBoundaryMax.ok, true);

    const invalid = ConfigController.validate({
      ...MINIMAL_CONFIG,
      color: { foregroundMuted: { light: "not-a-color", dark: 123 } },
      geometryScale: { radiusMultiplier: 3.5 },
      defaults: { input: { borderless: "yes" }, switch: { shape: "square" } },
    });
    assert.equal(invalid.ok, false);
    const invalidPaths = new Set(invalid.issues.map((issue) => issue.path));
    assert.ok(invalidPaths.has("/color/foregroundMuted/light"));
    assert.ok(invalidPaths.has("/color/foregroundMuted/dark"));
    assert.ok(invalidPaths.has("/geometryScale/radiusMultiplier"));
    assert.ok(invalidPaths.has("/defaults/input/borderless"));
    assert.ok(invalidPaths.has("/defaults/switch/shape"));

    const negativeMult = ConfigController.validate({
      ...MINIMAL_CONFIG,
      geometryScale: { radiusMultiplier: -0.1 },
    });
    assert.equal(negativeMult.ok, false);
    assert.ok(
      negativeMult.issues.some((issue) => issue.path === "/geometryScale/radiusMultiplier"),
    );

    const nonObjectAxes = ConfigController.validate({
      ...MINIMAL_CONFIG,
      geometryScale: "wide",
      defaults: { switch: "pill" },
    });
    assert.equal(nonObjectAxes.ok, false);
    assert.ok(nonObjectAxes.issues.some((issue) => issue.path === "/geometryScale"));
    assert.ok(nonObjectAxes.issues.some((issue) => issue.path === "/defaults/switch"));

    const schemaJson = JSON.stringify(ConfigController.generateJsonSchema());
    assert.ok(schemaJson.includes('"foregroundMuted"'));
    assert.ok(schemaJson.includes('"radiusMultiplier"'));
    assert.ok(schemaJson.includes('"borderless"'));
    assert.ok(schemaJson.includes('"switch"'));
  });

  await it("validates simplified border.style, surface.refraction, and scalar haptics/audio fields", () => {
    const defaultResolved = ConfigController.resolve(MINIMAL_CONFIG);
    assert.equal(defaultResolved.interaction.haptics, "standard");
    assert.equal(defaultResolved.interaction.audio, "none");

    for (const haptics of ["none", "subtle", "standard", "crisp"] as const) {
      const res = ConfigController.validate({ ...MINIMAL_CONFIG, interaction: { haptics } });
      assert.equal(res.ok, true);
      assert.equal(res.config.interaction.haptics, haptics);
    }

    for (const audio of ["none", "subtle", "tactile"] as const) {
      const res = ConfigController.validate({ ...MINIMAL_CONFIG, interaction: { audio } });
      assert.equal(res.ok, true);
      assert.equal(res.config.interaction.audio, audio);
    }

    const validRefraction = ConfigController.validate({
      ...MINIMAL_CONFIG,
      surface: {
        refraction: {
          specularIntensity: 0.72,
          fresnelEdge: 1.2325,
          lightAngle: "pointer-reactive",
        },
      },
    });
    assert.equal(validRefraction.ok, true);

    const validAngleNumber = ConfigController.validate({
      ...MINIMAL_CONFIG,
      surface: { refraction: { specularIntensity: 2, fresnelEdge: 2, lightAngle: 135 } },
    });
    assert.equal(validAngleNumber.ok, true);

    const borderStyleNone = ConfigController.validate({
      ...MINIMAL_CONFIG,
      surface: { border: { style: "none" } },
    });
    assert.equal(borderStyleNone.ok, false);
    assert.ok(borderStyleNone.issues.some((issue) => issue.path === "/surface/border/style"));

    const gyroReactive = ConfigController.validate({
      ...MINIMAL_CONFIG,
      surface: { refraction: { lightAngle: "gyro-reactive" } },
    });
    assert.equal(gyroReactive.ok, false);
    assert.ok(gyroReactive.issues.some((issue) => issue.path === "/surface/refraction/lightAngle"));

    const invalidRefraction = ConfigController.validate({
      ...MINIMAL_CONFIG,
      surface: {
        refraction: {
          specularIntensity: 2.5,
          fresnelEdge: -0.1,
          lightAngle: Number.POSITIVE_INFINITY,
        },
      },
    });
    assert.equal(invalidRefraction.ok, false);
    const refractionPaths = new Set(invalidRefraction.issues.map((issue) => issue.path));
    assert.ok(refractionPaths.has("/surface/refraction/specularIntensity"));
    assert.ok(refractionPaths.has("/surface/refraction/fresnelEdge"));
    assert.ok(refractionPaths.has("/surface/refraction/lightAngle"));

    const nonObjectRefraction = ConfigController.validate({
      ...MINIMAL_CONFIG,
      surface: { refraction: "glossy" },
    });
    assert.equal(nonObjectRefraction.ok, false);
    assert.ok(nonObjectRefraction.issues.some((issue) => issue.path === "/surface/refraction"));

    const legacyObjects = ConfigController.validate({
      ...MINIMAL_CONFIG,
      interaction: {
        haptics: { enabled: true, intensity: "standard" },
        audio: { enabled: false, profile: "none" },
      },
    });
    assert.equal(legacyObjects.ok, false);
    const legacyPaths = new Set(legacyObjects.issues.map((issue) => issue.path));
    assert.ok(legacyPaths.has("/interaction/haptics"));
    assert.ok(legacyPaths.has("/interaction/audio"));

    const invalidScalars = ConfigController.validate({
      ...MINIMAL_CONFIG,
      interaction: { haptics: "intense", audio: "loud" },
    });
    assert.equal(invalidScalars.ok, false);
    const invalidScalarPaths = new Set(invalidScalars.issues.map((issue) => issue.path));
    assert.ok(invalidScalarPaths.has("/interaction/haptics"));
    assert.ok(invalidScalarPaths.has("/interaction/audio"));

    const schema = ConfigController.generateJsonSchema();
    const schemaJson = JSON.stringify(schema);
    assert.equal(schemaJson.includes('"chromaticAberration"'), false);
    assert.equal(schemaJson.includes('"gyro-reactive"'), false);

    const rootProps = getObjectProperty(schema, "properties");

    const surfaceSchema = getObjectProperty(rootProps, "surface");
    const surfaceProps = getObjectProperty(surfaceSchema, "properties");

    const borderSchema = getObjectProperty(surfaceProps, "border");
    const borderProps = getObjectProperty(borderSchema, "properties");
    const borderStyleSchema = getObjectProperty(borderProps, "style");
    const borderStyleEnum: unknown = Reflect.get(borderStyleSchema, "enum");
    assert.ok(Array.isArray(borderStyleEnum));
    assert.equal(borderStyleEnum.includes("none"), false);

    const refractionSchema = getObjectProperty(surfaceProps, "refraction");
    const refractionProps = getObjectProperty(refractionSchema, "properties");
    assert.equal("index" in refractionProps, false);
    assert.equal("chromaticAberration" in refractionProps, false);
    const fresnelSchema = getObjectProperty(refractionProps, "fresnelEdge");
    assert.equal(Reflect.get(fresnelSchema, "maximum"), 2);

    const interactionSchema = getObjectProperty(rootProps, "interaction");
    const interactionProps = getObjectProperty(interactionSchema, "properties");

    const hapticsSchema = getObjectProperty(interactionProps, "haptics");
    assert.equal(Reflect.get(hapticsSchema, "type"), "string");
    assert.equal(Reflect.get(hapticsSchema, "default"), "standard");
    assert.deepEqual(Reflect.get(hapticsSchema, "enum"), ["none", "subtle", "standard", "crisp"]);
    assert.equal("properties" in hapticsSchema, false);

    const audioSchema = getObjectProperty(interactionProps, "audio");
    assert.equal(Reflect.get(audioSchema, "type"), "string");
    assert.equal(Reflect.get(audioSchema, "default"), "none");
    assert.deepEqual(Reflect.get(audioSchema, "enum"), ["none", "subtle", "tactile"]);
    assert.equal("properties" in audioSchema, false);
  });
});
