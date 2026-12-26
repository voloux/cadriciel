import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ConfigController } from "../../../dist/config/index.js";
import {
  ContrastAuditController,
  ContrastGuardModel,
  OklchColorModel,
  TokenCompilerController,
} from "../../../dist/tokens/index.js";

import type { PartialVolouxConfig } from "../../../dist/config/index.js";
import type { CompiledTokenSet } from "../../../dist/tokens/index.js";

const BRANDS = {
  black: "#000000",
  white: "#ffffff",
  navy: "#122645",
  aubergine: "#4a154b",
  yellow: "#ffd400",
  green: "#00a651",
  coral: "#ff5a5f",
  indigo: "#635bff",
  brown: "#5c3d2e",
} as const;

function compile(config: PartialVolouxConfig): CompiledTokenSet {
  return TokenCompilerController.compile(
    ConfigController.resolve({ preset: "elevated", ...config }),
  );
}

function deltaE(first: string, second: string): number {
  return OklchColorModel.computeDeltaE(
    OklchColorModel.parseToOklch(first),
    OklchColorModel.parseToOklch(second),
  );
}

await describe("Token contrast across brands", async () => {
  await it("writes links and selected labels in the brand color itself where it reads as text", () => {
    const light = { black: "#000000", navy: "#122645", aubergine: "#4a154b", brown: "#5c3d2e" };
    for (const [name, brand] of Object.entries(light)) {
      assert.equal(
        compile({ palette: { brand, neutral: "#64748B" } }).light.ramps.brand.step11,
        brand,
        name,
      );
    }
    for (const [name, brand] of Object.entries({ white: "#ffffff", yellow: "#ffd400" })) {
      assert.equal(
        compile({ palette: { brand, neutral: "#64748B" } }).dark.ramps.brand.step11,
        brand,
        name,
      );
    }
    // Neutral text stays muted, even when the gray it comes from is almost black.
    const { neutral } = compile({ palette: { brand: "#2563EB", neutral: "#111827" } }).light.ramps;
    assert.notEqual(neutral.step11, neutral.step9);
  });

  await it("keeps solid fills visible on every page surface for any brand", () => {
    const guard = new ContrastGuardModel("standard");
    for (const [name, brand] of Object.entries(BRANDS)) {
      const tokens = compile({ palette: { brand, neutral: "#64748B" } });
      for (const surface of [tokens.dark.canvas, tokens.dark.surface]) {
        assert.ok(
          guard.computeWcagRatio(tokens.dark.ramps.brand.step9, surface) >= 3,
          `${name}: ${tokens.dark.ramps.brand.step9} disappears on dark ${surface}`,
        );
      }
      assert.ok(
        deltaE(tokens.light.ramps.brand.step9, tokens.light.surface) >= 0.1,
        `${name}: ${tokens.light.ramps.brand.step9} disappears on light surfaces`,
      );
    }
  });

  await it("swaps black and white brands between schemes with matching ink", () => {
    const black = compile({ palette: { brand: "#000000", neutral: "#64748B" } });
    assert.equal(black.light.ramps.brand.step9, "#000000");
    assert.equal(black.dark.ramps.brand.step9, "#ffffff");
    const white = compile({ palette: { brand: "#ffffff", neutral: "#64748B" } });
    assert.equal(white.light.ramps.brand.step9, "#000000");
    assert.equal(white.dark.ramps.brand.step9, "#ffffff");
    const guard = new ContrastGuardModel("standard");
    for (const { ramps } of [black.light, black.dark, white.light, white.dark]) {
      assert.ok(guard.passes(ramps.brand.onSolid, ramps.brand.step9));
    }
  });

  await it("never changes a brand color that was set for one scheme on purpose", () => {
    for (const preserveBrandSeed of [true, false]) {
      const tokens = compile({
        palette: { brand: "#122645", neutral: "#64748B" },
        color: { preserveBrandSeed, brand: { dark: "#122645" } },
      });
      assert.equal(tokens.light.ramps.brand.step9, "#122645");
      assert.equal(tokens.dark.ramps.brand.step9, "#122645");
    }
  });

  await it("measures a translucent surface as the color that is seen on the page", () => {
    const canvas = { light: "#1f3d2b", dark: "#101418" };
    const surface = { light: "rgba(0, 0, 0, 0.12)", dark: "rgba(255, 255, 255, .06)" };
    const seen = {
      light: OklchColorModel.compositeOver(surface.light, canvas.light),
      dark: OklchColorModel.compositeOver(surface.dark, canvas.dark),
    };
    const palette = { brand: "#ffd60a", neutral: "#64748B" };
    const translucent = compile({ palette, color: { canvas, surface } });
    const opaque = compile({ palette, color: { canvas, surface: seen } });
    for (const scheme of ["light", "dark"] as const) {
      const { surface: painted, ...tokens } = translucent[scheme];
      const { surface: flat, ...expected } = opaque[scheme];
      assert.ok(OklchColorModel.parseToOklch(painted).alpha < 1, "painted as configured");
      assert.equal(flat, seen[scheme]);
      assert.deepEqual(tokens, expected, scheme);
    }
    assert.deepEqual(
      ContrastAuditController.audit(translucent),
      ContrastAuditController.audit(opaque),
    );
  });

  await it("derives usable secondary and accent colors from dark and light brands and none from gray ones", () => {
    for (const [name, brand] of Object.entries(BRANDS)) {
      const { light, dark } = compile({ palette: { brand, neutral: "#64748B" } });
      const isGray = OklchColorModel.parseToOklch(brand).c < 0.02;
      for (const { ramps } of [light, dark]) {
        for (const tone of ["secondary", "accent"] as const) {
          const { l, c } = OklchColorModel.parseToOklch(ramps[tone].step9);
          const label = `${name}: ${tone} ${ramps[tone].step9}`;
          if (isGray) {
            // A monochrome brand stays monochrome instead of gaining an arbitrary hue.
            assert.ok(c < 0.08, `${label} invented a color`);
          } else {
            assert.ok(l > 0.3 && l < 0.9 && c > 0.02, `${label} lost its color`);
          }
        }
      }
    }
  });

  await it("keeps text, muted text, and tone text readable on canvas, surface, and recessed fills", () => {
    for (const [name, brand] of Object.entries(BRANDS)) {
      for (const contrast of ["standard", "high", "apca-strict"] as const) {
        const tokens = compile({ palette: { brand, neutral: "#64748B" }, color: { contrast } });
        const failures = ContrastAuditController.audit(tokens).filter((entry) => !entry.passed);
        assert.deepEqual(
          failures.map((entry) => `${name} ${contrast} ${entry.scheme} ${entry.pair}`),
          [],
        );
      }
    }
  });

  await it("moves a configured color only as far as readability requires", () => {
    const canvas = { light: "#E2E9F2" };
    const surfaceRecessed = { light: "#CCD5DF" };
    const readable = compile({
      color: { canvas, surfaceRecessed, foregroundMuted: { light: "#4a4438" } },
    });
    assert.equal(readable.light.foregroundMuted, "#4a4438");

    const nudged = compile({
      color: { canvas, surfaceRecessed, foregroundMuted: { light: "#6B6357" } },
    });
    assert.notEqual(nudged.light.foregroundMuted, "#6b6357");
    assert.ok(deltaE(nudged.light.foregroundMuted, "#6b6357") < 0.05);
    const guard = new ContrastGuardModel("standard");
    assert.ok(guard.passes(nudged.light.foregroundMuted, nudged.light.surfaceRecessed));
  });

  await it("moves a fill only as far toward its quiet shade as the text on it requires", () => {
    const guard = new ContrastGuardModel("standard");
    const ink = "#5f6673";
    assert.equal(guard.resolveReadableFill("#e8ebf0", "#f1f3f6", [ink]), "#e8ebf0", "kept exact");

    const moved = guard.resolveReadableFill("#b8c2d0", "#f1f3f6", [ink, "#111111"]);
    assert.ok(guard.passes(ink, moved) && !guard.passes(ink, "#b8c2d0"));
    const [strong, fitted, quiet] = ["#b8c2d0", moved, "#f1f3f6"].map((color) =>
      guard.computeWcagRatio(color, "#000000"),
    );
    assert.ok(strong !== undefined && fitted !== undefined && quiet !== undefined);
    assert.ok(strong < fitted && fitted < quiet, `${moved} lies between the two`);

    assert.equal(
      guard.resolveReadableFill("#b8c2d0", "#c2cad6", ["#9aa3b2"]),
      "#b8c2d0",
      "moving would not make the text readable",
    );
  });

  await it("labels the default warning fill in dark ink", () => {
    const { light } = compile({});
    const guard = new ContrastGuardModel("standard");
    assert.ok(guard.computeWcagRatio(light.ramps.warning.onSolid, light.ramps.warning.step9) >= 7);
  });
});

await describe("OklchColorModel color math", async () => {
  await it("measures perceptual distance and flattens translucent colors", () => {
    assert.equal(deltaE("#336699", "#336699"), 0);
    assert.ok(Math.abs(deltaE("#000000", "#ffffff") - 1) < 0.001);
    assert.equal(OklchColorModel.compositeOver("rgba(0, 0, 0, 0.5)", "#ffffff"), "#808080");
    assert.equal(OklchColorModel.compositeOver("#123456", "#ffffff"), "#123456");
  });
});
