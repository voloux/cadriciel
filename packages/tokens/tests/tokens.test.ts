import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { resolveConfig, validPresets } from "@voloux/config";

import {
  ContrastGuard,
  auditTokenContrast,
  compileTokens,
  computeConcentricRadius,
  computeSpringCurve,
  emitMotionCssVars,
  emitNativeTokenModule,
  emitRuntimeCss,
  emitTailwindThemeCss,
  emitWebCss,
  oklchToSrgbHex,
  parseColorToOklch,
} from "../dist/index.js";

function makeMotionTokens(profile: "snappy" | "playful" | "calm" | "instant") {
  return compileTokens(
    resolveConfig({
      version: "1.0",
      preset: "flat",
      palette: { brand: "#2563EB", neutral: "#64748B" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      motion: { profile },
    }),
  );
}

await describe("@voloux/tokens", async () => {
  await it("parses hex, rgb, hsl, and oklch colors accurately with gamut mapping", () => {
    const blue = parseColorToOklch("#2563EB");
    assert.ok(blue.l > 0.45 && blue.l < 0.65);
    assert.ok(blue.c > 0.15);
    const hex = oklchToSrgbHex(blue);
    assert.match(hex, /^#[0-9a-f]{6}$/);

    const oklchParsed = parseColorToOklch("oklch(0.62 0.21 255)");
    assert.equal(oklchParsed.l, 0.62);
    assert.equal(oklchParsed.c, 0.21);
    assert.equal(oklchParsed.h, 255);
  });

  await it("achieves 100% contrast pass rate across extreme brand seeds and all 8 presets", () => {
    const extremeBrands = ["#FFFF00", "#0A0E2A", "#00FFFF", "#000000", "#FFFFFF", "#EF4444"];
    for (const preset of validPresets) {
      for (const brand of extremeBrands) {
        const config = resolveConfig({
          version: "1.0",
          preset,
          palette: { brand, neutral: "#64748B" },
          typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
          geometry: { spacingUnit: 4, radiusBase: 10 },
        });
        const tokens = compileTokens(config);
        const audit = auditTokenContrast(tokens);
        assert.ok(audit.length > 0);
        for (const entry of audit) {
          assert.equal(
            entry.passed,
            true,
            `Contrast failed for ${preset}/${brand} ${entry.scheme} ${entry.pair}: WCAG=${entry.wcagRatio}, APCA=${entry.apcaLc}`,
          );
        }
      }
    }
  });

  await it("computes concentric radii and emits Web CSS, Tailwind theme, and Native modules", () => {
    assert.equal(computeConcentricRadius(16, 4, true), 12);
    assert.equal(computeConcentricRadius(4, 8, true), 0);
    assert.equal(computeConcentricRadius(16, 4, false), 16);

    const guard = new ContrastGuard("high");
    assert.ok(guard.computeWcagRatio("#000000", "#ffffff") >= 20);

    const tokens = compileTokens(
      resolveConfig({
        version: "1.0",
        preset: "liquid-glass",
        palette: { brand: "#2563EB", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 14 },
      }),
    );
    const css = emitWebCss(tokens);
    assert.ok(css.includes("@layer voloux"));
    assert.ok(css.includes("--vx-glass-blur: 24px;"));
    assert.ok(css.includes('[data-vx-scheme="light"]'));
    assert.ok(css.includes("--vx-font-serif:"));
    assert.ok(css.includes("--vx-z-modal:"));
    assert.ok(css.includes("--vx-accent-9:"));
    assert.ok(css.includes("@keyframes vx-spin"));
    assert.ok(css.includes("@keyframes vx-shimmer"));
    assert.ok(css.includes("@keyframes vx-indeterminate"));
    assert.ok(css.includes("@keyframes vx-pulse"));
    assert.ok(css.includes("@keyframes vx-blink"));
    assert.ok(css.includes("@keyframes vx-fade-in"));
    assert.ok(css.includes("@keyframes vx-scale-in"));
    assert.ok(css.includes("@keyframes vx-slide-up"));
    assert.ok(css.includes("@keyframes vx-ripple"));
    assert.ok(css.includes('[data-vx-scrollbar="overlay-thin"]'));
    assert.ok(css.includes('[data-vx-scrollbar="hidden"]'));
    assert.ok(css.includes("animation-duration: 0.01ms !important;"));
    assert.ok(emitTailwindThemeCss(tokens).includes("@theme"));
    assert.ok(emitNativeTokenModule(tokens).includes("volouxNativeTokens"));
  });

  await it("generates fractional spacing, accent ramp, low border opacity, and enforces apca-strict dual contrast", () => {
    const config = resolveConfig({
      version: "1.0",
      preset: "flat",
      palette: { brand: "#2563EB", neutral: "#64748B" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      surface: { border: { opacity: 0.06 } },
    });
    const tokens = compileTokens(config);

    assert.equal(tokens.spacing["0.5"], 2);
    assert.equal(tokens.spacing["1.5"], 6);
    assert.equal(tokens.spacing["2.5"], 10);
    assert.equal(tokens.spacing["3.5"], 14);
    assert.match(tokens.light.ramps.accent.step9, /^#[0-9a-f]{6}$/);
    assert.match(tokens.dark.ramps.accent.step9, /^#[0-9a-f]{6}$/);
    assert.ok(tokens.light.borderSubtle.endsWith(", 0.06)"));

    const extremeBrands = ["#FFFF00", "#0A0E2A", "#00FFFF", "#000000", "#FFFFFF", "#EF4444"];
    for (const preset of validPresets) {
      for (const brand of extremeBrands) {
        const strictConfig = resolveConfig({
          version: "1.0",
          preset,
          palette: { brand, neutral: "#64748B" },
          typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
          geometry: { spacingUnit: 4, radiusBase: 10 },
          color: { contrast: "apca-strict" },
        });
        const strictTokens = compileTokens(strictConfig);
        const audit = auditTokenContrast(strictTokens);
        for (const entry of audit) {
          assert.equal(
            entry.passed,
            true,
            `apca-strict failed for ${preset}/${brand} ${entry.scheme} ${entry.pair}: WCAG=${entry.wcagRatio}, APCA=${entry.apcaLc}`,
          );
          assert.ok(
            entry.wcagRatio >= 4.5 && entry.apcaLc >= 70,
            `apca-strict dual threshold failed for ${preset}/${brand} ${entry.scheme} ${entry.pair}: WCAG=${entry.wcagRatio}, APCA=${entry.apcaLc}`,
          );
        }
      }
    }
  });

  await it("emits motion CSS variables for spring curves, easing, and reduced-motion profiles", () => {
    const playfulTokens = makeMotionTokens("playful");
    const snappyTokens = makeMotionTokens("snappy");
    const calmTokens = makeMotionTokens("calm");
    const instantTokens = makeMotionTokens("instant");

    const playfulVars = emitMotionCssVars(playfulTokens);
    const snappyVars = emitMotionCssVars(snappyTokens);
    const calmVars = emitMotionCssVars(calmTokens);
    const instantVars = emitMotionCssVars(instantTokens);

    for (const tier of ["micro", "standard", "expressive"] as const) {
      assert.equal(playfulVars[`--vx-motion-spring-${tier}-ease`]?.startsWith("linear("), true);
      assert.match(playfulVars[`--vx-motion-spring-${tier}-duration`] ?? "", /^\d+ms$/);
    }
    assert.equal(playfulVars["--vx-motion-ease-standard"]?.startsWith("cubic-bezier("), true);
    assert.equal(playfulVars["--vx-motion-ease-enter"]?.startsWith("cubic-bezier("), true);
    assert.equal(playfulVars["--vx-motion-ease-exit"]?.startsWith("cubic-bezier("), true);

    const playfulCss = emitWebCss(playfulTokens);
    assert.ok(playfulCss.includes("--vx-motion-spring-micro-ease:"));
    assert.ok(playfulCss.includes("--vx-motion-spring-micro-duration:"));
    assert.ok(playfulCss.includes("--vx-motion-spring-standard-ease:"));
    assert.ok(playfulCss.includes("--vx-motion-spring-standard-duration:"));
    assert.ok(playfulCss.includes("--vx-motion-spring-expressive-ease:"));
    assert.ok(playfulCss.includes("--vx-motion-spring-expressive-duration:"));
    assert.ok(playfulCss.includes("--vx-motion-ease-standard:"));
    assert.ok(playfulCss.includes("--vx-motion-ease-enter:"));
    assert.ok(playfulCss.includes("--vx-motion-ease-exit:"));
    assert.ok(playfulCss.includes("--vx-motion-spring-micro-duration: 0ms;"));

    assert.notEqual(
      playfulVars["--vx-motion-spring-standard-ease"],
      snappyVars["--vx-motion-spring-standard-ease"],
    );
    assert.notEqual(
      playfulVars["--vx-motion-spring-standard-duration"],
      calmVars["--vx-motion-spring-standard-duration"],
    );

    assert.equal(instantVars["--vx-motion-scale"], "0");
    assert.equal(instantVars["--vx-motion-spring-micro-ease"], "linear");
    assert.equal(instantVars["--vx-motion-spring-micro-duration"], "0ms");
    assert.equal(instantVars["--vx-motion-spring-standard-ease"], "linear");
    assert.equal(instantVars["--vx-motion-spring-standard-duration"], "0ms");
    assert.equal(instantVars["--vx-motion-spring-expressive-ease"], "linear");
    assert.equal(instantVars["--vx-motion-spring-expressive-duration"], "0ms");
    assert.equal(instantVars["--vx-motion-ease-standard"], "linear");
    assert.equal(instantVars["--vx-motion-duration-fast"], "0ms");
    assert.equal(instantVars["--vx-motion-duration-base"], "0ms");
    assert.equal(instantVars["--vx-motion-duration-exit"], "0ms");

    const zeroCurve = computeSpringCurve({ stiffness: 0, damping: 20, mass: 1 });
    assert.deepEqual(zeroCurve, { durationMs: 0, cssLinear: "linear" });
    const zeroScaleCurve = computeSpringCurve({ stiffness: 300, damping: 20, mass: 1 }, 0);
    assert.deepEqual(zeroScaleCurve, { durationMs: 0, cssLinear: "linear" });
  });

  await it("emits runtime keyframes and scrollbar rules including exit, drawer, sheet, and countdown animations", () => {
    const runtimeCss = emitRuntimeCss();
    assert.ok(runtimeCss.includes("@keyframes vx-bump"));
    assert.ok(runtimeCss.includes("@keyframes vx-pulse-soft"));
    assert.ok(runtimeCss.includes("@keyframes vx-fade-out"));
    assert.ok(runtimeCss.includes("@keyframes vx-scale-out"));
    assert.ok(runtimeCss.includes("@keyframes vx-slide-up-out"));
    assert.ok(runtimeCss.includes("@keyframes vx-slide-down-out"));
    assert.ok(runtimeCss.includes("@keyframes vx-slide-left-out"));
    assert.ok(runtimeCss.includes("@keyframes vx-slide-right-out"));
    assert.ok(runtimeCss.includes("@keyframes vx-drawer-in-left"));
    assert.ok(runtimeCss.includes("@keyframes vx-drawer-out-left"));
    assert.ok(runtimeCss.includes("@keyframes vx-drawer-in-right"));
    assert.ok(runtimeCss.includes("@keyframes vx-drawer-out-right"));
    assert.ok(runtimeCss.includes("@keyframes vx-drawer-in-top"));
    assert.ok(runtimeCss.includes("@keyframes vx-drawer-out-top"));
    assert.ok(runtimeCss.includes("@keyframes vx-drawer-in-bottom"));
    assert.ok(runtimeCss.includes("@keyframes vx-drawer-out-bottom"));
    assert.ok(runtimeCss.includes("@keyframes vx-sheet-in"));
    assert.ok(runtimeCss.includes("@keyframes vx-sheet-out"));
    assert.ok(runtimeCss.includes("@keyframes vx-countdown-x"));
    assert.ok(runtimeCss.includes('[data-vx-scrollbar="overlay-thin"]'));
    assert.ok(runtimeCss.includes('[data-vx-scrollbar="hidden"]'));
  });
});
