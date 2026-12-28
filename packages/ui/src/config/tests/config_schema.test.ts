import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ConfigController, configSchema } from "../../../dist/config/index.js";
import {
  TailwindThemeCssView,
  TokenCompilerController,
  WebCssView,
} from "../../../dist/tokens/index.js";

import type { ConfigSchemaNode, VolouxConfig } from "../../../dist/config/index.js";

const MINIMAL_CONFIG: VolouxConfig = {
  version: "1.0",
  preset: "flat",
  palette: { brand: "#2563EB", neutral: "#64748B" },
  typography: { fontFamily: { sans: ["Inter", "system-ui"] }, baseSize: 16 },
  geometry: { spacingUnit: 4, radiusBase: 8 },
};

function issuePaths(input: unknown): Set<string> {
  return new Set(ConfigController.validate(input).issues.map((issue) => issue.path));
}

function radiusIssues(cardRadius: string): readonly string[] {
  return ConfigController.collectIssues({
    ...MINIMAL_CONFIG,
    defaults: { tokens: { cardRadius } },
  }).map((issue) => `${issue.path}: ${issue.message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function collectSchemaPaths(node: ConfigSchemaNode, path: string, out: string[]): void {
  out.push(path);
  if (node.kind === "object") {
    for (const [key, child] of Object.entries(node.properties)) {
      collectSchemaPaths(child, `${path}/${key}`, out);
    }
  }
}

function collectJsonSchemaPaths(schema: unknown, path: string, out: string[]): void {
  out.push(path);
  if (!isRecord(schema) || !isRecord(schema.properties)) {
    return;
  }
  assert.equal(schema.additionalProperties, false, `${path} must reject unknown keys`);
  for (const [key, child] of Object.entries(schema.properties)) {
    collectJsonSchemaPaths(child, `${path}/${key}`, out);
  }
}

await describe("@voloux/ui/config schema contract", async () => {
  await it("derives the JSON Schema and the validator from the same schema tree", () => {
    const schemaPaths: string[] = [];
    collectSchemaPaths(configSchema, "", schemaPaths);
    const jsonSchemaPaths: string[] = [];
    collectJsonSchemaPaths(ConfigController.generateJsonSchema(), "", jsonSchemaPaths);
    assert.deepEqual(jsonSchemaPaths.toSorted(), schemaPaths.toSorted());
    assert.ok(schemaPaths.includes("/motion/springs/micro/damping"));
    assert.ok(schemaPaths.includes("/layout/zIndex/tooltip"));
    assert.ok(schemaPaths.includes("/icons/strokeWidth"));
    assert.ok(schemaPaths.includes("/surface/texture/grainScale"));
    assert.ok(schemaPaths.includes("/typographyScale/weights/semibold"));
  });

  await it("validates the motion, layout, icons, color, and geometryScale axes", () => {
    const paths = issuePaths({
      ...MINIMAL_CONFIG,
      color: { scheme: "sepia", contrast: "extreme", darkModel: "void", semantic: "red" },
      geometryScale: { density: "cozy", touchTargetMin: -4, concentricRadius: "yes" },
      motion: {
        profile: "zippy",
        durationScale: -1,
        springs: { micro: { stiffness: 300 } },
        easing: { enter: [0.2, 0, 0.4], exit: [1.4, 0, 0.2, 1] },
        reducedMotion: "never",
        layoutTransitions: 1,
      },
      layout: {
        direction: "sideways",
        safeArea: "always",
        scrollbar: "chunky",
        adaptivePresentation: "phone",
        zIndex: { modal: 1.5 },
      },
      icons: { strokeWidth: 0, lineCap: "butt", defaultSize: "20px", opticalWeightMatch: "on" },
      defaults: { toast: { position: "middle" }, date: { firstDayOfWeek: 7 }, sheet: "blur" },
    });
    for (const expected of [
      "/color/scheme",
      "/color/contrast",
      "/color/darkModel",
      "/color/semantic",
      "/geometryScale/density",
      "/geometryScale/touchTargetMin",
      "/geometryScale/concentricRadius",
      "/motion/profile",
      "/motion/durationScale",
      "/motion/springs/micro/damping",
      "/motion/springs/micro/mass",
      "/motion/easing/enter",
      "/motion/easing/exit",
      "/motion/reducedMotion",
      "/motion/layoutTransitions",
      "/layout/direction",
      "/layout/safeArea",
      "/layout/scrollbar",
      "/layout/adaptivePresentation",
      "/layout/zIndex/modal",
      "/icons/strokeWidth",
      "/icons/lineCap",
      "/icons/defaultSize",
      "/icons/opticalWeightMatch",
      "/defaults/toast/position",
      "/defaults/date/firstDayOfWeek",
      "/defaults/sheet",
    ]) {
      assert.ok(paths.has(expected), `expected an issue at ${expected}`);
    }
  });

  await it("reports unknown keys at every nesting level with a suggestion", () => {
    const result = ConfigController.validate({
      ...MINIMAL_CONFIG,
      surface: { borderr: { width: 1 }, elevation: { shadowTnt: "brand" } },
      interaction: { focusRing: { colour: "#fff" } },
    });
    assert.equal(result.ok, false);
    const byPath = new Map(result.issues.map((issue) => [issue.path, issue]));
    const typo = byPath.get("/surface/borderr");
    assert.ok(typo !== undefined);
    assert.equal(typo.code, "unknown-property");
    assert.ok(typo.message.includes('Unknown configuration property "surface.borderr".'));
    assert.ok(typo.message.includes('Did you mean "border"?'));
    assert.equal(
      byPath.get("/surface/elevation/shadowTnt")?.message.includes('"shadowTint"'),
      true,
    );
    assert.ok(byPath.has("/interaction/focusRing/colour"));

    const enumTypo = ConfigController.validate({ ...MINIMAL_CONFIG, preset: "elevatd" });
    assert.equal(enumTypo.ok, false);
    assert.equal(enumTypo.issues[0]?.message.includes('Did you mean "elevated"?'), true);
  });

  await it("classifies issues so callers can tell unusable values from out-of-range ones", () => {
    const issues = ConfigController.collectIssues({
      ...MINIMAL_CONFIG,
      palette: { brand: "blue", neutral: "#64748B" },
      typography: { fontFamily: { sans: ["Inter"] }, baseSize: 64 },
      geometry: { spacingUnit: "4" },
      layout: { breakpoints: { sm: 900, md: 800 } },
    });
    const codes = new Map(issues.map((issue) => [issue.path, issue.code]));
    assert.equal(codes.get("/palette/brand"), "invalid-value");
    assert.equal(codes.get("/typography/baseSize"), "out-of-range");
    assert.equal(codes.get("/geometry/spacingUnit"), "invalid-type");
    assert.equal(codes.get("/geometry/radiusBase"), "missing-required");
    assert.equal(codes.get("/layout/breakpoints"), "inconsistent");
  });

  await it("accepts only lengths it can calculate with as component radii", () => {
    for (const valid of ["0", "8", "8px", "0.5rem", ".5rem", "12.5px"]) {
      assert.deepEqual(radiusIssues(valid), [], valid);
    }
    for (const invalid of ["50%", "var(--radius)", "-4px", "large", "8em", ""]) {
      const [issue = ""] = radiusIssues(invalid);
      assert.ok(issue.startsWith("/defaults/tokens/cardRadius: Expected a length"), invalid);
    }
  });

  await it("resolves the focus ring, scrim, disabled, chip, and link axes", () => {
    const defaults = ConfigController.resolve(MINIMAL_CONFIG);
    assert.equal(defaults.interaction.disabledOpacity, 0.5);
    assert.equal(defaults.defaults.chip.shape, "pill");
    assert.deepEqual(defaults.defaults.link, { tone: "brand", underline: "hover" });

    const branded = ConfigController.resolve({
      ...MINIMAL_CONFIG,
      color: {
        focusRing: { light: "#FF6600", dark: "#FFCC00" },
        scrim: { light: "rgb(15 23 42 / 0.6)" },
      },
      interaction: { disabledOpacity: 0.38 },
      defaults: {
        button: { fontWeight: "regular" },
        chip: { shape: "rounded" },
        link: { tone: "neutral", underline: "always" },
      },
    });
    assert.equal(branded.interaction.disabledOpacity, 0.38);
    assert.equal(branded.defaults.button.fontWeight, "regular");
    assert.equal(branded.defaults.chip.shape, "rounded");
    assert.deepEqual(branded.defaults.link, { tone: "neutral", underline: "always" });

    const tokens = TokenCompilerController.compile(branded);
    assert.equal(tokens.light.focusRing.toLowerCase(), "#ff6600");
    assert.equal(tokens.dark.focusRing.toLowerCase(), "#ffcc00");
    assert.ok(tokens.light.scrim.includes("0.6"), `scrim keeps its opacity: ${tokens.light.scrim}`);
    assert.equal(
      tokens.dark.scrim,
      TokenCompilerController.compile(defaults).dark.scrim,
      "an unset scheme keeps its default scrim",
    );

    assert.ok(
      issuePaths({ ...MINIMAL_CONFIG, interaction: { disabledOpacity: 0.1 } }).has(
        "/interaction/disabledOpacity",
      ),
    );
  });

  await it("validates partial overrides without requiring the root axes", () => {
    assert.deepEqual(
      ConfigController.collectIssues({ palette: { brand: "#ff0000" } }, "partial"),
      [],
    );
    assert.deepEqual(
      ConfigController.collectIssues({ preset: "soft", geometry: {} }, "partial"),
      [],
    );
    const partialIssues = ConfigController.collectIssues(
      {
        palette: { brand: "nope" },
        typography: { fontFamily: {} },
        motion: { springs: { standard: { stiffness: 200, damping: 20 } } },
      },
      "partial",
    );
    const paths = new Set(partialIssues.map((issue) => issue.path));
    assert.ok(paths.has("/palette/brand"));
    assert.ok(paths.has("/typography/fontFamily/sans"));
    assert.ok(paths.has("/motion/springs/standard/mass"));
    assert.ok(ConfigController.collectIssues({ palette: { brand: "#ff0000" } }, "full").length > 0);
  });

  await it("throws a descriptive error for an unknown preset instead of a TypeError on undefined", () => {
    const broken: unknown = { ...MINIMAL_CONFIG, preset: "glassmorphic" };
    assert.throws(
      () => {
        Reflect.apply(ConfigController.resolve, ConfigController, [broken]);
      },
      { message: /Unknown preset "glassmorphic"\. Expected one of: flat, elevated/u },
    );
  });

  await it("merges a partial override into a source config without resolving it", () => {
    const merged = ConfigController.merge(
      { ...MINIMAL_CONFIG, surface: { border: { width: 2, colorMode: "strong" } } },
      { preset: "soft", geometry: { radiusBase: 5 }, surface: { border: { width: 1 } } },
    );
    assert.equal(merged.preset, "soft");
    assert.deepEqual(merged.geometry, { spacingUnit: 4, radiusBase: 5 });
    assert.deepEqual(merged.surface, { border: { width: 1, colorMode: "strong" } });
    assert.equal(merged.motion, undefined);
    assert.deepEqual(
      ConfigController.resolve(merged),
      ConfigController.resolve(
        { ...MINIMAL_CONFIG, surface: { border: { width: 2, colorMode: "strong" } } },
        { preset: "soft", geometry: { radiusBase: 5 }, surface: { border: { width: 1 } } },
      ),
    );
  });

  await it("quotes font family names that are not valid unquoted CSS identifiers", () => {
    assert.deepEqual(
      ConfigController.normalizeFontStack([
        "Source Sans 3",
        "Exo 2",
        "Inter",
        "SF Pro Text",
        "system-ui",
      ]),
      ['"Source Sans 3"', '"Exo 2"', "Inter", "SF Pro Text", "system-ui"],
    );
    assert.deepEqual(
      ConfigController.normalizeFontStack([
        '"Helvetica Neue"',
        "'Fira Code'",
        "var(--font-geist-sans)",
      ]),
      ['"Helvetica Neue"', "'Fira Code'", "var(--font-geist-sans)"],
    );
    assert.deepEqual(
      ConfigController.normalizeFontStack(["Inter, Roboto 2 , sans-serif", "  ", "Inter"]),
      ["Inter", '"Roboto 2"', "sans-serif"],
    );

    const resolved = ConfigController.resolve({
      ...MINIMAL_CONFIG,
      typography: { fontFamily: { sans: ["Source Sans 3", "sans-serif"] }, baseSize: 16 },
      typographyScale: { fontFamily: { mono: ["Monaspace Neon 2", "monospace"] } },
    });
    assert.deepEqual(resolved.typography.fontFamily.sans, ['"Source Sans 3"', "sans-serif"]);
    assert.deepEqual(resolved.typography.fontFamily.mono, ['"Monaspace Neon 2"', "monospace"]);
    assert.deepEqual(resolved.typography.fontFamily.display, ['"Source Sans 3"', "sans-serif"]);

    const css = WebCssView.render(TokenCompilerController.compile(resolved));
    assert.ok(css.includes('--vx-font-sans: "Source Sans 3", sans-serif;'));
    assert.ok(css.includes('--vx-font-mono: "Monaspace Neon 2", monospace;'));
  });

  await it("keeps explicit semantic seeds exact when preserveBrandSeed is enabled", () => {
    const base: VolouxConfig = {
      ...MINIMAL_CONFIG,
      preset: "editorial",
      palette: { brand: "#635BFF", neutral: "#425466" },
    };
    const reshaped = TokenCompilerController.compile(
      ConfigController.resolve({ ...base, color: { semantic: { danger: "#D92D20" } } }),
    );
    assert.notEqual(reshaped.light.ramps.danger.step9, "#d92d20");

    const preserved = TokenCompilerController.compile(
      ConfigController.resolve({
        ...base,
        color: { preserveBrandSeed: true, semantic: { danger: "#D92D20", success: "#00C853" } },
      }),
    );
    assert.equal(preserved.light.ramps.brand.step9, "#635bff");
    assert.equal(preserved.light.ramps.danger.step9, "#d92d20");
    assert.equal(preserved.light.ramps.success.step9, "#00c853");
    // Tones without an explicit seed keep following the preset's chroma scale.
    assert.equal(preserved.light.ramps.warning.step9, reshaped.light.ramps.warning.step9);
  });

  await it("emits global CSS variables in parity with the scoped provider variables", () => {
    const tokens = TokenCompilerController.compile(ConfigController.resolve(MINIMAL_CONFIG));
    const css = WebCssView.render(tokens);
    assert.ok(css.includes(`--vx-brand: ${tokens.light.ramps.brand.step9};`));
    assert.ok(css.includes(`--vx-accent: ${tokens.dark.ramps.accent.step9};`));
    assert.ok(css.includes("--vx-max-font-scale: 2;"));
    assert.ok(css.includes("@media (forced-colors: active)"));
    assert.ok(css.includes("outline: 2px solid Highlight !important;"));
    assert.equal(css.includes("opacity: 0.72;"), false);

    // The default pressable focus outline follows interaction.focusRing instead of a fixed 2px.
    const wideRingCss = WebCssView.render(
      TokenCompilerController.compile(
        ConfigController.resolve({
          ...MINIMAL_CONFIG,
          interaction: { focusRing: { width: 4, offset: 0 } },
        }),
      ),
    );
    assert.ok(wideRingCss.includes("--vx-focus-ring-width: 4px;"));
    assert.ok(wideRingCss.includes("--vx-focus-ring-offset: 0px;"));
    assert.ok(
      wideRingCss.includes("outline: var(--vx-focus-ring-width, 2px) solid var(--vx-focus-ring);"),
    );

    const tailwind = TailwindThemeCssView.render(tokens);
    assert.ok(tailwind.includes("--color-brand: var(--vx-brand-9);"));
    assert.ok(tailwind.includes("--color-danger-foreground: var(--vx-danger-on-solid);"));
    assert.ok(tailwind.includes("--color-muted-foreground: var(--vx-fg-muted);"));
    assert.ok(tailwind.includes(`--radius-xl: ${tokens.radii.xl}px;`));
    assert.ok(tailwind.includes("--spacing: 4px;"));
  });
});
