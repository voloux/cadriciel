import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createElement } from "react";

import { DomTestController } from "@voloux/test-utils";

import { ConfigController } from "../dist/config/index.js";
import { Button, Heading, Switch, TextField, VolouxProvider } from "../dist/index.js";
import { SurfaceRecipeController } from "../dist/surface/index.web.js";
import { ContrastAuditController, TokenCompilerController } from "../dist/tokens/index.js";

import type { VolouxConfig } from "../dist/config/index.js";

const RESKLAR_CONFIG: VolouxConfig = {
  $schema: "https://voloux.dev/schemas/config-v1.json",
  version: "1.0",
  preset: "outlined",
  palette: { brand: "#6190AA", neutral: "#857569" },
  typography: {
    fontFamily: {
      sans: [
        "Instrument Sans",
        "ui-sans-serif",
        "system-ui",
        "-apple-system",
        "Segoe UI",
        "Noto Sans",
        "sans-serif",
      ],
    },
    baseSize: 16,
  },
  geometry: { spacingUnit: 4, radiusBase: 10 },
  color: {
    scheme: "light",
    contrast: "standard",
    darkModel: "tonal-lift",
    semantic: {
      secondary: "#3B6379",
      accent: "#C08A3E",
      success: "#4E7A52",
      warning: "#C08A3E",
      danger: "#A9432F",
      info: "#6190AA",
    },
    canvas: { light: "#FBF7F4", dark: "#201D1E" },
    brand: { light: "#6190AA", dark: "#6190AA" },
    surface: { light: "#FFFFFF", dark: "#2E292A" },
    surfaceRecessed: { light: "#EBE2DA", dark: "#151314" },
    foreground: { light: "#302728", dark: "#FBF7F4" },
    foregroundMuted: { light: "#604D4F", dark: "#C7B8AC" },
    border: { light: "#DED2C8", dark: "#403A3B" },
    borderStrong: { light: "#C7B8AC", dark: "#5B5254" },
    preserveBrandSeed: true,
    chromaScale: 1,
  },
  surface: {
    material: "matte",
    border: { width: 1, style: "solid", opacity: 0, colorMode: "subtle" },
    elevation: { model: "hover-lift", intensity: 1, offsetScale: 1, shadowTint: "foreground" },
  },
  typographyScale: {
    fontFamily: {
      display: [
        "Familjen Grotesk",
        "ui-sans-serif",
        "system-ui",
        "-apple-system",
        "Segoe UI",
        "Noto Sans",
        "sans-serif",
      ],
      serif: ["Georgia", "ui-serif", "serif"],
      mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
    },
    roles: { body: "sans", heading: "display", ui: "sans" },
    scaleRatio: 1.2,
    weights: { regular: 400, medium: 500, semibold: 600, bold: 600 },
    lineHeightScale: 1.5,
    letterSpacingOffset: 0,
    headingLetterSpacing: -0.025,
    headingTransform: "none",
    uiTransform: "none",
    tabularNumerals: true,
  },
  geometryScale: { density: "comfortable", concentricRadius: false, radiusMultiplier: 1 },
  motion: {
    profile: "snappy",
    durationScale: 1,
    easing: { enter: [0.16, 1, 0.3, 1], exit: [0.65, 0, 0.35, 1], standard: [0.2, 0, 0, 1] },
  },
  interaction: {
    press: { scale: 0.96, opacity: 1, effect: "tint" },
    hover: { lift: 1, glow: 0, magnetism: 0 },
    focusRing: { width: 2, offset: 2, style: "solid", visibility: "keyboard-only" },
  },
  icons: { strokeWidth: 1.75, lineCap: "round", opticalWeightMatch: true, defaultSize: 16 },
  defaults: {
    button: { emphasis: "solid", shape: "rounded", fontWeight: "semibold", textTransform: "none" },
    input: { emphasis: "outline", shape: "rounded", borderless: false, fill: "surface" },
    card: { emphasis: "outline", tier: "raised", radius: "lg" },
    badge: { emphasis: "soft", shape: "pill", textTransform: "none" },
    tabs: { variant: "segmented" },
    avatar: { shape: "circle" },
    sheet: { backdropBlur: false },
    toast: { position: "bottom-end" },
    switch: { shape: "pill" },
  },
};

await describe("Resklar Uniform 100% brand fidelity", async () => {
  await it("validates cleanly and compiles exact light and dark tokens with zero contrast failures or adjusted seeds", () => {
    const validation = ConfigController.validate(RESKLAR_CONFIG);
    assert.equal(validation.ok, true, JSON.stringify(validation.issues));

    const resolved = ConfigController.resolve(RESKLAR_CONFIG);
    const tokens = TokenCompilerController.compile(resolved);

    const audit = ContrastAuditController.audit(tokens);
    const failures = audit.filter((entry) => !entry.passed);
    assert.deepEqual(failures, []);
    assert.deepEqual(TokenCompilerController.findAdjustedSeedColors(tokens), []);

    // Light tokens match Resklar Uniform verbatim
    assert.equal(tokens.light.canvas, "#fbf7f4");
    assert.equal(tokens.light.surface, "#ffffff");
    assert.equal(tokens.light.surfaceRecessed, "#ebe2da");
    assert.equal(tokens.light.foreground, "#302728");
    assert.equal(tokens.light.foregroundMuted, "#604d4f");
    assert.equal(tokens.light.borderSubtle, "#ded2c8");
    assert.equal(tokens.light.borderStrong, "#c7b8ac");
    assert.equal(tokens.light.focusRing, "#6190aa");
    assert.equal(tokens.light.ramps.brand.step9, "#6190aa");
    assert.equal(tokens.light.ramps.brand.onSolid, "#ffffff");
    assert.equal(tokens.light.ramps.secondary.step9, "#3b6379");
    assert.equal(tokens.light.ramps.accent.step9, "#c08a3e");
    assert.equal(tokens.light.ramps.success.step9, "#4e7a52");
    assert.equal(tokens.light.ramps.warning.step9, "#c08a3e");
    assert.equal(tokens.light.ramps.danger.step9, "#a9432f");
    assert.equal(tokens.light.ramps.info.step9, "#6190aa");

    // Dark tokens match Resklar Uniform verbatim
    assert.equal(tokens.dark.canvas, "#201d1e");
    assert.equal(tokens.dark.surface, "#2e292a");
    assert.equal(tokens.dark.surfaceRecessed, "#151314");
    assert.equal(tokens.dark.foreground, "#fbf7f4");
    assert.equal(tokens.dark.foregroundMuted, "#c7b8ac");
    assert.equal(tokens.dark.borderSubtle, "#403a3b");
    assert.equal(tokens.dark.borderStrong, "#5b5254");
    assert.equal(tokens.dark.ramps.brand.step9, "#6190aa");
    assert.equal(tokens.dark.ramps.brand.onSolid, "#ffffff");

    // Geometry, typography scale, motion, and interaction
    assert.equal(tokens.radii.md, 10);
    assert.equal(tokens.controlHeights.md, 40);
    assert.deepEqual(
      { fontSize: tokens.typography.xs.fontSize, lineHeight: tokens.typography.xs.lineHeight },
      { fontSize: 12, lineHeight: 16 },
    );
    assert.deepEqual(
      { fontSize: tokens.typography.sm.fontSize, lineHeight: tokens.typography.sm.lineHeight },
      { fontSize: 14, lineHeight: 20 },
    );
    assert.deepEqual(
      { fontSize: tokens.typography.md.fontSize, lineHeight: tokens.typography.md.lineHeight },
      { fontSize: 16, lineHeight: 24 },
    );
    assert.deepEqual(
      { fontSize: tokens.typography.lg.fontSize, lineHeight: tokens.typography.lg.lineHeight },
      { fontSize: 18, lineHeight: 26 },
    );
    assert.equal(resolved.motion.profile, "snappy");
    assert.deepEqual(resolved.motion.easing.standard, [0.2, 0, 0, 1]);
    assert.deepEqual(resolved.interaction.focusRing, {
      width: 2,
      offset: 2,
      style: "solid",
      visibility: "keyboard-only",
    });
  });

  await it("resolves exact Resklar surface recipes for buttons, cards, overlays, soft badges, and recessed tracks", () => {
    const tokens = TokenCompilerController.compile(ConfigController.resolve(RESKLAR_CONFIG));

    // Primary button (light): borderless solid, flat at rest, hover-lift shadow on hover, settles on press
    const btnRest = SurfaceRecipeController.resolve(tokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "rest",
      scheme: "light",
    });
    assert.equal(btnRest.backgroundColor, "#6190aa");
    assert.equal(btnRest.foregroundColor, "#ffffff");
    assert.equal(btnRest.borderWidth, 0);
    assert.equal(btnRest.borderStyle, "none");
    assert.equal(btnRest.boxShadow, "none");

    const btnHover = SurfaceRecipeController.resolve(tokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "hover",
      scheme: "light",
    });
    assert.equal(btnHover.transformTranslateY, -1);
    assert.equal(btnHover.boxShadow, "0 6px 16px -2px rgba(23, 19, 19, 0.141)");

    const btnHoverDark = SurfaceRecipeController.resolve(tokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "hover",
      scheme: "dark",
    });
    assert.ok(btnHoverDark.boxShadow.startsWith("0 6px 16px -2px rgba("));
    assert.ok(btnHoverDark.boxShadow.endsWith(", 0.141)"));

    const btnPress = SurfaceRecipeController.resolve(tokens, {
      tier: "raised",
      emphasis: "solid",
      tone: "brand",
      state: "press",
      scheme: "light",
    });
    assert.equal(btnPress.transformScale, 0.96);
    assert.equal(btnPress.transformTranslateY, 1);
    assert.equal(btnPress.opacity, 1);
    assert.equal(btnPress.boxShadow, "none");

    // Card (light & dark): surface fill, border -> borderStrong on hover, hover-lift shadow
    for (const scheme of ["light", "dark"] as const) {
      const expectedBg = scheme === "light" ? "#ffffff" : "#2e292a";
      const expectedBorder = scheme === "light" ? "#ded2c8" : "#403a3b";
      const expectedStrong = scheme === "light" ? "#c7b8ac" : "#5b5254";

      const cardRest = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "outline",
        tone: "neutral",
        state: "rest",
        scheme,
      });
      assert.equal(cardRest.backgroundColor, expectedBg);
      assert.equal(cardRest.borderColor, expectedBorder);
      assert.equal(cardRest.borderWidth, 1);
      assert.equal(cardRest.boxShadow, "none");

      const cardHover = SurfaceRecipeController.resolve(tokens, {
        tier: "raised",
        emphasis: "outline",
        tone: "neutral",
        state: "hover",
        scheme,
      });
      assert.equal(cardHover.borderColor, expectedStrong);
      assert.equal(cardHover.transformTranslateY, -1);
      assert.ok(cardHover.boxShadow.startsWith("0 6px 16px -2px rgba("));

      // Overlay (Modal / Dialog / SidePanel): 1px custom border and resting shadow
      const overlayRest = SurfaceRecipeController.resolve(tokens, {
        tier: "overlay",
        emphasis: "soft",
        tone: "neutral",
        state: "rest",
        scheme,
      });
      assert.equal(overlayRest.borderWidth, 1);
      assert.equal(overlayRest.borderColor, expectedBorder);
      assert.ok(overlayRest.boxShadow.startsWith("0 6px 16px -2px rgba("));

      // Chromatic soft badges & alerts: completely borderless in both light and dark
      for (const tone of ["brand", "success", "warning", "danger"] as const) {
        const soft = SurfaceRecipeController.resolve(tokens, {
          tier: "base",
          emphasis: "soft",
          tone,
          state: "rest",
          scheme,
        });
        assert.equal(soft.borderWidth, 0);
        assert.equal(soft.borderStyle, "none");
      }

      // Recessed track / input tier: never casts hover shadow
      const recessedRest = SurfaceRecipeController.resolve(tokens, {
        tier: "recessed",
        emphasis: "outline",
        tone: "neutral",
        state: "rest",
        scheme,
      });
      const recessedHover = SurfaceRecipeController.resolve(tokens, {
        tier: "recessed",
        emphasis: "outline",
        tone: "neutral",
        state: "hover",
        scheme,
      });
      assert.equal(recessedRest.boxShadow, "none");
      assert.equal(recessedHover.boxShadow, "none");
    }
  });

  await it("renders SSR TextField, Button, Heading, and Switch with Resklar surface fill, fonts, and flat thumb", () => {
    const lightHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: RESKLAR_CONFIG, scheme: "light" },
        createElement(Heading, { level: 1 }, "Resklar"),
        createElement(Button, {}, "Continue"),
        createElement(TextField, { placeholder: "Email" }),
        createElement(Switch, { label: "Alerts" }),
      ),
    );
    assert.ok(lightHtml.includes("Familjen Grotesk"));
    assert.ok(lightHtml.includes("Instrument Sans"));
    assert.ok(lightHtml.includes("background-color:#6190aa"));
    assert.ok(lightHtml.includes("background-color:#ffffff"));
    assert.ok(lightHtml.includes("border-color:#c7b8ac"));
    assert.equal(lightHtml.includes("0 1px 2px rgba(0, 0, 0, 0.2)"), false);

    const darkHtml = DomTestController.renderSsr(
      createElement(
        VolouxProvider,
        { config: RESKLAR_CONFIG, scheme: "dark" },
        createElement(TextField, { placeholder: "Email" }),
      ),
    );
    assert.ok(darkHtml.includes("background-color:#2e292a"));
    assert.ok(darkHtml.includes("border-color:#5b5254"));
  });
});
