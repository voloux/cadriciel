import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ConfigController, validPresets } from "@voloux/ui/config";

import {
  ColorSpaceController,
  ContrastAuditController,
  ContrastGuardModel,
  MotionCssVarsView,
  NativeTokenModuleView,
  RuntimeCssView,
  TailwindThemeCssView,
  TokenCompilerController,
  WebCssView,
} from "../../../dist/tokens/index.js";

function makeMotionTokens(profile: "snappy" | "playful" | "calm" | "instant") {
  return TokenCompilerController.compile(
    ConfigController.resolve({
      version: "1.0",
      preset: "flat",
      palette: { brand: "#2563EB", neutral: "#64748B" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      motion: { profile },
    }),
  );
}

await describe("@voloux/ui/tokens", async () => {
  await it("parses hex, rgb, hsl, and oklch colors accurately with gamut mapping", () => {
    const blue = ColorSpaceController.parseToOklch("#2563EB");
    assert.ok(blue.l > 0.45 && blue.l < 0.65);
    assert.ok(blue.c > 0.15);
    const hex = ColorSpaceController.oklchToSrgbHex(blue);
    assert.match(hex, /^#[0-9a-f]{6}$/);

    const oklchParsed = ColorSpaceController.parseToOklch("oklch(0.62 0.21 255)");
    assert.equal(oklchParsed.l, 0.62);
    assert.equal(oklchParsed.c, 0.21);
    assert.equal(oklchParsed.h, 255);
  });

  await it("achieves 100% contrast pass rate across extreme brand seeds and all 16 presets including step10", () => {
    const extremeBrands = [
      "#FFFF00",
      "#00FF00",
      "#111111",
      "#0A0E2A",
      "#00FFFF",
      "#000000",
      "#FFFFFF",
      "#2563EB",
      "#EF4444",
    ];
    for (const preset of validPresets) {
      for (const brand of extremeBrands) {
        const config = ConfigController.resolve({
          version: "1.0",
          preset,
          palette: { brand, neutral: "#64748B" },
          typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
          geometry: { spacingUnit: 4, radiusBase: 10 },
        });
        const tokens = TokenCompilerController.compile(config);
        const audit = ContrastAuditController.audit(tokens);
        assert.ok(audit.length > 0);
        assert.ok(audit.some((entry) => entry.pair.endsWith(".step10")));
        assert.ok(audit.some((entry) => entry.pair === "foregroundMuted/canvas"));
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
    assert.equal(TokenCompilerController.computeConcentricRadius(16, 4, true), 12);
    assert.equal(TokenCompilerController.computeConcentricRadius(4, 8, true), 0);
    assert.equal(TokenCompilerController.computeConcentricRadius(16, 4, false), 16);

    const guard = new ContrastGuardModel("high");
    assert.ok(guard.computeWcagRatio("#000000", "#ffffff") >= 20);

    const tokens = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "liquid-glass",
        palette: { brand: "#2563EB", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 14 },
      }),
    );
    const css = WebCssView.render(tokens);
    assert.ok(css.includes("@layer voloux"));
    assert.ok(css.includes("--vx-glass-blur: 28px;"));
    assert.ok(css.includes('[data-vx-scheme="light"]'));
    assert.ok(css.includes("--vx-font-serif:"));
    assert.ok(css.includes("--vx-font-body:"));
    assert.ok(css.includes("--vx-font-heading:"));
    assert.ok(css.includes("--vx-font-ui:"));
    assert.ok(css.includes("--vx-font-quote: var(--vx-font-serif);"));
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
    assert.ok(TailwindThemeCssView.render(tokens).includes("@theme"));
    assert.ok(NativeTokenModuleView.render(tokens).includes("volouxNativeTokens"));
  });

  await it("generates fractional spacing, accent ramp, low border opacity, and enforces apca-strict dual contrast", () => {
    const config = ConfigController.resolve({
      version: "1.0",
      preset: "flat",
      palette: { brand: "#2563EB", neutral: "#64748B" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
      surface: { border: { opacity: 0.06 } },
    });
    const tokens = TokenCompilerController.compile(config);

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
        const strictConfig = ConfigController.resolve({
          version: "1.0",
          preset,
          palette: { brand, neutral: "#64748B" },
          typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
          geometry: { spacingUnit: 4, radiusBase: 10 },
          color: { contrast: "apca-strict" },
        });
        const strictTokens = TokenCompilerController.compile(strictConfig);
        const audit = ContrastAuditController.audit(strictTokens);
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

    const playfulVars = MotionCssVarsView.render(playfulTokens);
    const snappyVars = MotionCssVarsView.render(snappyTokens);
    const calmVars = MotionCssVarsView.render(calmTokens);
    const instantVars = MotionCssVarsView.render(instantTokens);

    for (const tier of ["micro", "standard", "expressive"] as const) {
      assert.equal(playfulVars[`--vx-motion-spring-${tier}-ease`]?.startsWith("linear("), true);
      assert.match(playfulVars[`--vx-motion-spring-${tier}-duration`] ?? "", /^\d+ms$/);
    }
    assert.equal(playfulVars["--vx-motion-ease-standard"]?.startsWith("cubic-bezier("), true);
    assert.equal(playfulVars["--vx-motion-ease-enter"]?.startsWith("cubic-bezier("), true);
    assert.equal(playfulVars["--vx-motion-ease-exit"]?.startsWith("cubic-bezier("), true);

    const playfulCss = WebCssView.render(playfulTokens);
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

    const zeroCurve = TokenCompilerController.computeSpringCurve({
      stiffness: 0,
      damping: 20,
      mass: 1,
    });
    assert.deepEqual(zeroCurve, { durationMs: 0, cssLinear: "linear" });
    const zeroScaleCurve = TokenCompilerController.computeSpringCurve(
      { stiffness: 300, damping: 20, mass: 1 },
      0,
    );
    assert.deepEqual(zeroScaleCurve, { durationMs: 0, cssLinear: "linear" });
  });

  await it("emits runtime keyframes and scrollbar rules including exit, drawer, sheet, and countdown animations", () => {
    const runtimeCss = RuntimeCssView.render();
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
    assert.ok(runtimeCss.includes('[data-vx-pressable="true"]:focus-visible'));
    assert.ok(runtimeCss.includes("from { opacity: 0.16; scale: 0; }"));
    const keyframes = runtimeCss.match(/@keyframes [\w-]+ \{\n(?: .*\n)+\}/g) ?? [];
    assert.ok(keyframes.length > 30);
    for (const rule of keyframes) {
      assert.doesNotMatch(rule, /transform: (?:translate|scale|rotate)/, "replaces own transform");
    }
    assert.ok(runtimeCss.includes("input::placeholder"));
    assert.ok(runtimeCss.includes("-webkit-search-cancel-button"));
    assert.ok(runtimeCss.includes("-webkit-font-smoothing: antialiased;"));
  });

  await it("produces optically snapped monotonic typography scales and crisp micro spring settling across all presets", () => {
    const base = {
      version: "1.0" as const,
      palette: { brand: "#2563EB", neutral: "#64748B" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
    };

    for (const preset of validPresets) {
      const tokens = TokenCompilerController.compile(ConfigController.resolve({ ...base, preset }));
      const steps = [
        tokens.typography.xs,
        tokens.typography.sm,
        tokens.typography.md,
        tokens.typography.lg,
        tokens.typography.xl,
        tokens.typography.displaySm,
        tokens.typography.displayMd,
        tokens.typography.displayLg,
      ];
      for (let i = 1; i < steps.length; i += 1) {
        const prev = steps[i - 1];
        const curr = steps[i];
        assert.ok(prev !== undefined && curr !== undefined);
        assert.ok(
          curr.fontSize > prev.fontSize,
          `Non-monotonic fontSize in ${preset} at index ${i}: ${prev.fontSize} -> ${curr.fontSize}`,
        );
        assert.ok(
          curr.lineHeight > prev.lineHeight,
          `Non-monotonic lineHeight in ${preset} at index ${i}: ${prev.lineHeight} -> ${curr.lineHeight}`,
        );
      }

      const microCurve = TokenCompilerController.computeSpringCurve(
        tokens.config.motion.springs.micro,
        tokens.config.motion.durationScale,
      );
      if (tokens.config.motion.durationScale > 0) {
        let maxMs = 450;
        if (tokens.config.motion.profile === "snappy") {
          maxMs = 320;
        } else if (tokens.config.motion.profile === "calm") {
          maxMs = 650;
        }
        assert.ok(
          microCurve.durationMs >= 100 && microCurve.durationMs <= maxMs,
          `Expected crisp micro spring settling for ${preset}, got ${microCurve.durationMs}ms`,
        );
      }
    }

    const editorialCss = WebCssView.render(
      TokenCompilerController.compile(ConfigController.resolve({ ...base, preset: "editorial" })),
    );
    assert.ok(editorialCss.includes("--vx-font-body: var(--vx-font-serif);"));
    assert.ok(editorialCss.includes("--vx-font-heading: var(--vx-font-serif);"));
    assert.ok(editorialCss.includes("--vx-font-ui: var(--vx-font-sans);"));

    const terminalCss = WebCssView.render(
      TokenCompilerController.compile(ConfigController.resolve({ ...base, preset: "terminal" })),
    );
    assert.ok(terminalCss.includes("--vx-font-body: var(--vx-font-mono);"));
    assert.ok(terminalCss.includes("--vx-font-heading: var(--vx-font-mono);"));
    assert.ok(terminalCss.includes("--vx-font-ui: var(--vx-font-mono);"));
  });

  await it("enforces preset-specific radii caps, soft border fallback, and neumorphic canvas headroom", () => {
    const base = {
      version: "1.0" as const,
      palette: { brand: "#2563EB", neutral: "#64748B" },
      typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
      geometry: { spacingUnit: 4, radiusBase: 8 },
    };

    const brutalist = TokenCompilerController.compile(
      ConfigController.resolve({ ...base, preset: "brutalist" }),
    );
    assert.equal(brutalist.radii.full, 0);

    const sharpOutlined = TokenCompilerController.compile(
      ConfigController.resolve({
        ...base,
        preset: "outlined",
        geometry: { spacingUnit: 4, radiusBase: 0 },
      }),
    );
    assert.equal(sharpOutlined.radii.md, 0);
    assert.equal(sharpOutlined.radii.full, 9999);

    const terminal = TokenCompilerController.compile(
      ConfigController.resolve({ ...base, preset: "terminal" }),
    );
    assert.equal(terminal.radii.full, 3);

    const soft = TokenCompilerController.compile(
      ConfigController.resolve({ ...base, preset: "soft" }),
    );
    assert.ok(soft.light.borderSubtle.endsWith(", 0.14)"));
    assert.ok(soft.dark.borderSubtle.endsWith(", 0.14)"));

    const neumorphic = TokenCompilerController.compile(
      ConfigController.resolve({ ...base, preset: "neumorphic" }),
    );
    const neuLightL = ColorSpaceController.parseToOklch(neumorphic.light.canvas).l;
    const neuDarkL = ColorSpaceController.parseToOklch(neumorphic.dark.canvas).l;
    assert.ok(
      neuLightL < 0.95 && neuLightL > 0.88,
      `Expected light shadow headroom, got L=${neuLightL}`,
    );
    assert.ok(
      neuDarkL > 0.18 && neuDarkL < 0.25,
      `Expected dark shadow headroom, got L=${neuDarkL}`,
    );
  });

  await it("supports preserveBrandSeed, per-scheme brand, canvas-anchored dark neutral ramp, and custom surface/border/foreground", () => {
    const duolingo = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#58CC02", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 12 },
        color: { preserveBrandSeed: true },
      }),
    );
    assert.equal(duolingo.light.ramps.brand.step9, "#58cc02");
    assert.equal(duolingo.dark.ramps.brand.step9, "#58cc02");
    for (const entry of ContrastAuditController.audit(duolingo)) {
      assert.equal(entry.passed, true, `Failed contrast on ${entry.scheme} ${entry.pair}`);
    }

    const strictFallback = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "high-contrast",
        palette: { brand: "#58CC02", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 8 },
        color: { preserveBrandSeed: true, contrast: "high" },
      }),
    );
    for (const entry of ContrastAuditController.audit(strictFallback)) {
      assert.equal(entry.passed, true, `Failed high contrast fallback on ${entry.pair}`);
    }

    const vercel = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#171717", neutral: "#666666" },
        typography: { fontFamily: { sans: ["Geist", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 6 },
        color: {
          brand: { light: "#171717", dark: "#FFFFFF" },
          canvas: { light: "#FFFFFF", dark: "#000000" },
          surface: { light: "#FAFAFA", dark: "#0A0A0A" },
          surfaceRecessed: { light: "#F5F5F5", dark: "#050505" },
          foreground: { light: "#171717", dark: "#EDEDED" },
          border: { light: "#EAEAEA", dark: "#262626" },
          preserveBrandSeed: true,
        },
        surface: { border: { opacity: 1 } },
      }),
    );
    assert.equal(vercel.light.ramps.brand.step9, "#171717");
    assert.equal(vercel.dark.ramps.brand.step9, "#ffffff");
    assert.equal(vercel.dark.focusRing, "#ffffff");
    assert.equal(vercel.light.hasCustomSurface, true);
    assert.equal(vercel.light.surface, "#fafafa");
    assert.equal(vercel.dark.surface, "#0a0a0a");
    assert.equal(vercel.dark.hasCustomSurfaceRecessed, true);
    assert.equal(vercel.dark.surfaceRecessed, "#050505");
    assert.equal(vercel.dark.foreground, "#ededed");
    assert.equal(vercel.dark.hasCustomBorder, true);
    assert.equal(vercel.dark.borderSubtle, "#262626");
    assert.equal(vercel.dark.borderStrong, "#262626");
    for (const entry of ContrastAuditController.audit(vercel)) {
      assert.equal(entry.passed, true, `Failed Vercel contrast on ${entry.scheme} ${entry.pair}`);
    }

    const discord = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#5865F2", neutral: "#4E5058" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 8 },
        color: {
          canvas: { dark: "#313338" },
          border: { light: "#DDDDDD", dark: "#3F4147" },
          preserveBrandSeed: true,
        },
        surface: { border: { opacity: 0.5 } },
      }),
    );
    const canvasL = ColorSpaceController.parseToOklch(discord.dark.canvas).l;
    const step1L = ColorSpaceController.parseToOklch(discord.dark.ramps.neutral.step1).l;
    const step2L = ColorSpaceController.parseToOklch(discord.dark.ramps.neutral.step2).l;
    const step3L = ColorSpaceController.parseToOklch(discord.dark.ramps.neutral.step3).l;
    const step4L = ColorSpaceController.parseToOklch(discord.dark.ramps.neutral.step4).l;
    const step5L = ColorSpaceController.parseToOklch(discord.dark.ramps.neutral.step5).l;
    assert.ok(step1L < canvasL, `Expected recessed step1 (${step1L}) < canvas (${canvasL})`);
    assert.ok(step2L > canvasL, `Expected step2 (${step2L}) > canvas (${canvasL})`);
    assert.ok(step3L > step2L && step4L > step3L && step5L > step4L);
    assert.equal(discord.light.borderSubtle, "#dddddd");
    assert.equal(discord.light.borderStrong, "#dddddd");
    assert.equal(discord.dark.borderSubtle, "#3f4147");
    assert.equal(discord.dark.borderStrong, "#3f4147");
    assert.equal(discord.dark.ramps.brand.step9, "#5865f2");

    const flatOpaqueBorder = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#2563EB", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 8 },
        color: { border: { light: "#DDDDDD", dark: "rgba(63, 65, 71, 0.5)" } },
      }),
    );
    assert.equal(flatOpaqueBorder.light.borderSubtle, "#dddddd");
    assert.equal(flatOpaqueBorder.light.borderStrong, "#dddddd");
    assert.ok(flatOpaqueBorder.dark.borderSubtle.endsWith(", 0.5)"));
    assert.equal(flatOpaqueBorder.dark.borderStrong, "#3f4147");
  });

  await it("preserves accessible brand step11, supports color.foregroundMuted, and applies geometryScale.radiusMultiplier", () => {
    const blackBrand = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#000000", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        color: { preserveBrandSeed: true },
      }),
    );
    assert.equal(blackBrand.light.ramps.brand.step11, "#000000");

    const steamDarkBrand = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#66C0F4", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        color: { preserveBrandSeed: true },
      }),
    );
    assert.equal(steamDarkBrand.dark.ramps.brand.step11, "#66c0f4");

    const lowContrastYellow = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#FFFF00", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        color: { preserveBrandSeed: true },
      }),
    );
    const guard = new ContrastGuardModel("standard");
    assert.notEqual(lowContrastYellow.light.ramps.brand.step11, "#ffff00");
    assert.equal(
      guard.passes(
        lowContrastYellow.light.ramps.brand.step11,
        lowContrastYellow.light.ramps.brand.step1,
        "text",
      ),
      true,
    );

    const mutedAccessible = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#2563EB", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        color: {
          canvas: { light: "#FFFFFF", dark: "#0A0A0A" },
          foregroundMuted: { light: "#555555", dark: "#9CA3AF" },
        },
      }),
    );
    assert.equal(mutedAccessible.light.foregroundMuted, "#555555");
    assert.equal(mutedAccessible.dark.foregroundMuted, "#9ca3af");
    for (const entry of ContrastAuditController.audit(mutedAccessible)) {
      assert.equal(entry.passed, true, `Contrast failed on ${entry.scheme} ${entry.pair}`);
    }

    const mutedInaccessible = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#2563EB", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        color: {
          canvas: { light: "#FFFFFF", dark: "#0A0A0A" },
          foregroundMuted: { light: "#E5E5E5", dark: "#1A1A1A" },
        },
      }),
    );
    assert.notEqual(mutedInaccessible.light.foregroundMuted, "#e5e5e5");
    assert.notEqual(mutedInaccessible.dark.foregroundMuted, "#1a1a1a");
    for (const entry of ContrastAuditController.audit(mutedInaccessible)) {
      assert.equal(entry.passed, true, `Fallback failed on ${entry.scheme} ${entry.pair}`);
    }

    const presetDefaultRadius = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#2563EB", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
      }),
    );
    assert.equal(presetDefaultRadius.radii.md, 8);

    const multipliedRadius = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "flat",
        palette: { brand: "#2563EB", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        geometryScale: { radiusMultiplier: 1.5 },
      }),
    );
    assert.equal(multipliedRadius.radii.md, 15);

    const sharpMultipliedRadius = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "elevated",
        palette: { brand: "#2563EB", neutral: "#64748B" },
        typography: { fontFamily: { sans: ["Inter", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        geometryScale: { radiusMultiplier: 0 },
      }),
    );
    assert.equal(sharpMultipliedRadius.radii.md, 0);
  });

  await it("supports color.borderStrong independently of color.border in light and dark schemes", () => {
    const distinctBorders = TokenCompilerController.compile(
      ConfigController.resolve({
        version: "1.0",
        preset: "outlined",
        palette: { brand: "#6190AA", neutral: "#857569" },
        typography: { fontFamily: { sans: ["Instrument Sans", "sans-serif"] }, baseSize: 16 },
        geometry: { spacingUnit: 4, radiusBase: 10 },
        color: {
          border: { light: "#DED2C8", dark: "#403A3B" },
          borderStrong: { light: "#C7B8AC", dark: "#5B5254" },
        },
      }),
    );
    assert.equal(distinctBorders.light.hasCustomBorder, true);
    assert.equal(distinctBorders.light.borderSubtle, "#ded2c8");
    assert.equal(distinctBorders.light.borderStrong, "#c7b8ac");
    assert.equal(distinctBorders.dark.hasCustomBorder, true);
    assert.equal(distinctBorders.dark.borderSubtle, "#403a3b");
    assert.equal(distinctBorders.dark.borderStrong, "#5b5254");
  });

  await it("emits OS accessibility media queries, atomic theme switching, and pointer queries in RuntimeCssView", () => {
    const css = RuntimeCssView.render();
    assert.ok(css.includes("prefers-reduced-motion: reduce"));
    assert.ok(css.includes("prefers-reduced-transparency: reduce"));
    assert.ok(css.includes("forced-colors: active"));
    assert.ok(css.includes("data-vx-theme-switching"));
    assert.ok(css.includes("hover: hover") && css.includes("pointer: fine"));
    assert.ok(css.includes("pointer: coarse"));
  });

  await it("emits a native module that type-checks", () => {
    const tokens = TokenCompilerController.compile(ConfigController.resolve({ preset: "flat" }));
    const source = NativeTokenModuleView.render(tokens);
    // TypeScript only accepts a const assertion on the object literal, not on the frozen result.
    assert.ok(source.startsWith("export const volouxNativeTokens = Object.freeze({"));
    assert.ok(source.endsWith("} as const);\n"));
  });

  await it("maps Tailwind's scales onto the configured type, spacing, and breakpoints", () => {
    const tokens = TokenCompilerController.compile(
      ConfigController.resolve({
        preset: "flat",
        geometry: { spacingUnit: 4 },
        geometryScale: { density: "compact" },
        layout: { breakpoints: { md: 800 } },
        typography: { baseSize: 14 },
        typographyScale: { weights: { medium: 510 } },
      }),
    );
    const css = TailwindThemeCssView.render(tokens);
    const { sm, md, displayLg } = tokens.typography;
    for (const line of [
      "--spacing: 3.4px;",
      "--breakpoint-md: 800px;",
      "--font-weight-medium: 510;",
      `--text-sm: ${String(sm.fontSize)}px;`,
      `--text-base: ${String(md.fontSize)}px;`,
      `--text-base--line-height: ${String(md.lineHeight)}px;`,
      `--text-4xl--letter-spacing: ${String(displayLg.letterSpacing)}em;`,
    ]) {
      assert.ok(css.includes(line), `${line} in\n${css}`);
    }
  });
});
