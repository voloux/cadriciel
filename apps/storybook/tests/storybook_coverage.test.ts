import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { ConfigController, validPresets } from "@voloux/ui/config";

import { defaultStorybookConfig } from "../src/constants/default_storybook_config.ts";
import { studioBrandThemes } from "../src/constants/studio_brand_themes.ts";
import { welcomeShowcasePresets } from "../src/constants/welcome_showcase_presets.ts";
import { StorybookConfigController } from "../src/controllers/storybook_config_controller.ts";

const testsDir = dirname(fileURLToPath(import.meta.url));
const storybookRoot = resolve(testsDir, "..");
const storiesRoot = resolve(storybookRoot, "src", "stories");
const uiComponentsDir = resolve(storybookRoot, "..", "..", "packages", "ui", "src", "components");
const indexJsonPath = resolve(storybookRoot, "storybook-static", "index.json");

const DOMAIN_FOLDERS = [
  "layout",
  "typography",
  "actions",
  "forms",
  "selection",
  "temporal",
  "navigation",
  "overlays",
  "feedback",
  "collections",
  "media",
  "surfaces",
] as const;

const EXPECTED_ROOT_KEYS = [
  "$schema",
  "version",
  "preset",
  "palette",
  "typography",
  "geometry",
  "color",
  "surface",
  "typographyScale",
  "geometryScale",
  "motion",
  "interaction",
  "layout",
  "icons",
  "defaults",
] as const;

function slugToPascalCase(slug: string): string {
  return slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
}

await describe("@voloux/storybook complete 126-component and configuration coverage", async () => {
  await it("provides a 1:1 story file for every single component in packages/ui/src/components/", () => {
    const componentNames = readdirSync(uiComponentsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => slugToPascalCase(entry.name))
      .toSorted();

    assert.equal(componentNames.length, 126);

    const storyEntries: Array<{ readonly name: string; readonly fullPath: string }> = [];
    for (const domain of DOMAIN_FOLDERS) {
      const domainDir = resolve(storiesRoot, domain);
      assert.ok(existsSync(domainDir), `Missing domain story folder: ${domain}`);
      const files = readdirSync(domainDir, { withFileTypes: true })
        .filter((entry) => entry.isFile() && entry.name.endsWith(".stories.tsx"))
        .map((entry) => entry.name);
      for (const file of files) {
        storyEntries.push({
          name: file.replace(/\.stories\.tsx$/, ""),
          fullPath: resolve(domainDir, file),
        });
      }
    }

    const storyNames = storyEntries.map((entry) => entry.name).toSorted();
    assert.deepEqual(storyNames, componentNames);

    let playStoryCount = 0;
    const rawNumericSpacingPattern =
      /<(?:Stack|Grid|Masonry|Surface)\b[^>]*\b(?:gap|padding)=\{[1-6]\}/;
    const overlayGlassNames = new Set(["Modal", "Drawer", "BottomSheet"]);

    for (const entry of storyEntries) {
      const source = readFileSync(entry.fullPath, "utf8");
      assert.ok(
        source.includes("export default"),
        `Story ${entry.name} must have a default CSF meta export`,
      );
      assert.ok(source.includes('tags: ["autodocs"]'), `Story ${entry.name} must enable autodocs`);
      assert.ok(
        source.includes("export const Playground"),
        `Story ${entry.name} must export a Playground story`,
      );
      const namedExports = source.match(/^export const [A-Z][A-Za-z0-9]*\b/gm) ?? [];
      assert.ok(
        namedExports.length >= 2,
        `Story ${entry.name} must export at least 2 named stories (found ${namedExports.length})`,
      );
      assert.equal(
        rawNumericSpacingPattern.test(source),
        false,
        `Story ${entry.name} must not use raw numeric gap={1..6} or padding={1..6} on Stack/Grid/Masonry/Surface`,
      );
      assert.ok(
        /description\s*:\s*\{\s*component\s*:/.test(source),
        `Story ${entry.name} must define parameters.docs.description.component`,
      );
      if (overlayGlassNames.has(entry.name)) {
        const glassIndex = source.indexOf("LiquidGlassOnMesh");
        assert.ok(glassIndex !== -1, `Story ${entry.name} must define LiquidGlassOnMesh`);
        assert.equal(
          /useState\(\s*true\s*\)/.test(source.slice(glassIndex)),
          false,
          `Story ${entry.name} must not initialize LiquidGlassOnMesh with useState(true)`,
        );
      }
      if (/\bplay\s*:\s*async\b|\bplay\s*:\s*\(/.test(source)) {
        playStoryCount += 1;
      }
    }

    assert.ok(
      playStoryCount >= 25,
      `Expected at least 25 component stories to define play: interaction tests (found ${playStoryCount})`,
    );
  });

  await it("round-trips every VolouxConfig root key and validates cleanly across all 16 presets", () => {
    for (const preset of validPresets) {
      const resolved = ConfigController.resolve({ ...defaultStorybookConfig, preset });
      const flat = StorybookConfigController.toFlatControls(resolved);
      const reconstructed = StorybookConfigController.fromFlatControls(flat);

      for (const key of EXPECTED_ROOT_KEYS) {
        assert.ok(
          key in reconstructed && reconstructed[key] !== undefined,
          `Missing VolouxConfig root key "${key}" for preset "${preset}"`,
        );
      }

      const easing = reconstructed.motion?.easing;
      assert.ok(easing !== undefined);
      assert.ok(easing.enter !== undefined);
      assert.ok(easing.exit !== undefined);
      assert.ok(easing.standard !== undefined);

      const validation = ConfigController.validate(reconstructed);
      assert.equal(
        validation.ok,
        true,
        `Expected valid VolouxConfig for preset "${preset}", issues: ${JSON.stringify(validation.issues)}`,
      );

      const reResolved = ConfigController.resolve(reconstructed);
      assert.equal(
        reResolved.geometry.radiusBase,
        resolved.geometry.radiusBase,
        `Expected radiusBase round-trip fidelity for preset "${preset}"`,
      );
      assert.equal(
        reResolved.geometry.radiusMultiplier,
        resolved.geometry.radiusMultiplier,
        `Expected radiusMultiplier round-trip fidelity for preset "${preset}"`,
      );
      assert.equal(
        reResolved.surface.refraction.fresnelEdge,
        resolved.surface.refraction.fresnelEdge,
        `Expected fresnelEdge round-trip fidelity for preset "${preset}"`,
      );
      assert.ok(
        reResolved.surface.refraction.fresnelEdge >= 0 &&
          reResolved.surface.refraction.fresnelEdge <= 2,
        `Expected fresnelEdge within [0, 2] for preset "${preset}"`,
      );
      assert.equal(reResolved.interaction.haptics, resolved.interaction.haptics);
      assert.equal(reResolved.interaction.audio, resolved.interaction.audio);
      assert.equal(reResolved.defaults.switch.shape, resolved.defaults.switch.shape);
      assert.equal(reResolved.defaults.input.borderless, resolved.defaults.input.borderless);
      assert.deepEqual(reResolved.color.foregroundMuted, resolved.color.foregroundMuted);
    }
  });

  await it("round-trips custom Cycle 2 config options through flat controls without loss", () => {
    const customResolved = ConfigController.resolve({
      ...defaultStorybookConfig,
      preset: "soft",
      color: {
        ...defaultStorybookConfig.color,
        foregroundMuted: { light: "#475569", dark: "#94A3B8" },
      },
      geometryScale: { radiusMultiplier: 1.5 },
      surface: { refraction: { fresnelEdge: 1.2325 } },
      interaction: { haptics: "crisp", audio: "tactile" },
      defaults: { input: { borderless: true }, switch: { shape: "sharp" } },
    });

    const flat = StorybookConfigController.toFlatControls(customResolved);
    assert.equal(flat.defaultSwitchShape, "sharp");
    assert.equal(flat.defaultInputBorderless, true);
    assert.equal(flat.radiusMultiplier, 1.5);
    assert.equal(flat.fresnelEdge, 1.2325);
    assert.equal(flat.hapticsIntensity, "crisp");
    assert.equal(flat.audioProfile, "tactile");
    assert.equal(flat.foregroundMutedLight, "#475569");
    assert.equal(flat.foregroundMutedDark, "#94A3B8");

    const reconstructed = StorybookConfigController.fromFlatControls(flat);
    assert.ok(reconstructed.defaults !== undefined);
    assert.ok(reconstructed.geometryScale !== undefined);
    assert.ok(reconstructed.color !== undefined);
    assert.ok(reconstructed.color.foregroundMuted !== undefined);
    assert.ok(reconstructed.surface !== undefined);
    assert.ok(reconstructed.interaction !== undefined);
    assert.equal(reconstructed.surface.refraction?.fresnelEdge, 1.2325);
    assert.equal(reconstructed.interaction.haptics, "crisp");
    assert.equal(reconstructed.interaction.audio, "tactile");
    assert.equal(reconstructed.defaults.switch?.shape, "sharp");
    assert.equal(reconstructed.defaults.input?.borderless, true);
    assert.equal(reconstructed.geometryScale.radiusMultiplier, 1.5);
    assert.equal(reconstructed.color.foregroundMuted.light, "#475569");
    assert.equal(reconstructed.color.foregroundMuted.dark, "#94A3B8");

    const validation = ConfigController.validate(reconstructed);
    assert.equal(
      validation.ok,
      true,
      `Expected valid custom Cycle 2 VolouxConfig, issues: ${JSON.stringify(validation.issues)}`,
    );

    const reResolved = ConfigController.resolve(reconstructed);
    assert.equal(reResolved.geometry.radiusBase, customResolved.geometry.radiusBase);
    assert.equal(reResolved.geometry.radiusMultiplier, 1.5);
    assert.equal(reResolved.surface.refraction.fresnelEdge, 1.2325);
    assert.equal(reResolved.interaction.haptics, "crisp");
    assert.equal(reResolved.interaction.audio, "tactile");
    assert.equal(reResolved.defaults.switch.shape, "sharp");
    assert.equal(reResolved.defaults.input.borderless, true);
    assert.deepEqual(reResolved.color.foregroundMuted, { light: "#475569", dark: "#94A3B8" });
  });

  await it("validates every curated Welcome showcase preset and Config Studio brand theme", () => {
    assert.ok(welcomeShowcasePresets.length >= 10);
    assert.ok(studioBrandThemes.length >= 10);
    for (const item of welcomeShowcasePresets) {
      const validation = ConfigController.validate(item.config);
      assert.equal(
        validation.ok,
        true,
        `Invalid welcomeShowcasePresets entry "${item.id}": ${JSON.stringify(validation.issues)}`,
      );
    }
    for (const theme of studioBrandThemes) {
      const validation = ConfigController.validate(theme.config);
      assert.equal(
        validation.ok,
        true,
        `Invalid studioBrandThemes entry "${theme.id}": ${JSON.stringify(validation.issues)}`,
      );
    }

    const resklarTheme = studioBrandThemes.find((theme) => theme.id === "resklar");
    assert.ok(resklarTheme !== undefined, 'Expected "resklar" in studioBrandThemes');
    const resklarResolved = ConfigController.resolve(resklarTheme.config);
    const resklarFlat = StorybookConfigController.toFlatControls(resklarResolved);
    assert.equal(resklarFlat.elevationModel, "hover-lift");
    assert.equal(resklarFlat.defaultInputFill, "surface");
    assert.equal(resklarFlat.headingFontRole, "display");
    assert.equal(resklarFlat.borderLight, "#DED2C8");
    assert.equal(resklarFlat.borderStrongLight, "#C7B8AC");
    assert.equal(resklarFlat.borderDark, "#403A3B");
    assert.equal(resklarFlat.borderStrongDark, "#5B5254");

    const resklarRoundTrip = StorybookConfigController.fromFlatControls(resklarFlat);
    const resklarRoundTripValidation = ConfigController.validate(resklarRoundTrip);
    assert.equal(
      resklarRoundTripValidation.ok,
      true,
      JSON.stringify(resklarRoundTripValidation.issues),
    );
    const resklarReResolved = ConfigController.resolve(resklarRoundTrip);
    assert.deepEqual(resklarReResolved.color.canvas, resklarResolved.color.canvas);
    assert.deepEqual(resklarReResolved.color.surface, resklarResolved.color.surface);
    assert.deepEqual(
      resklarReResolved.color.surfaceRecessed,
      resklarResolved.color.surfaceRecessed,
    );
    assert.deepEqual(resklarReResolved.color.foreground, resklarResolved.color.foreground);
    assert.deepEqual(
      resklarReResolved.color.foregroundMuted,
      resklarResolved.color.foregroundMuted,
    );
    assert.deepEqual(resklarReResolved.color.border, resklarResolved.color.border);
    assert.deepEqual(resklarReResolved.color.borderStrong, resklarResolved.color.borderStrong);
    assert.equal(resklarReResolved.surface.elevation.model, "hover-lift");
    assert.equal(resklarReResolved.defaults.input.fill, "surface");
    assert.equal(resklarReResolved.typography.roles.heading, "display");
  });

  await it("builds storybook-static/index.json indexing Overview, public assets, and all 126 component titles", () => {
    assert.ok(
      existsSync(indexJsonPath),
      "Expected apps/storybook/storybook-static/index.json to exist (run pnpm run build-storybook first)",
    );
    for (const assetName of ["favicon.svg", "voloux-wordmark-light.svg", "og-card.svg"]) {
      assert.ok(
        existsSync(resolve(storybookRoot, "storybook-static", assetName)),
        `Expected public static asset "${assetName}" in apps/storybook/storybook-static/`,
      );
    }
    const raw: unknown = JSON.parse(readFileSync(indexJsonPath, "utf8"));
    const uniqueTitles = new Set<string>();
    const entryIds: string[] = [];
    if (typeof raw === "object" && raw !== null && "entries" in raw) {
      const entriesRecord = raw.entries;
      if (typeof entriesRecord === "object" && entriesRecord !== null) {
        entryIds.push(...Object.keys(entriesRecord));
        const entryValues: unknown[] = Object.values(entriesRecord);
        for (const value of entryValues) {
          if (
            typeof value === "object" &&
            value !== null &&
            "title" in value &&
            typeof value.title === "string"
          ) {
            uniqueTitles.add(value.title);
          }
        }
      }
    }

    assert.equal(
      entryIds[0],
      "getting-started-welcome--docs",
      `Expected Getting Started/Welcome to be the first indexed entry (found ${String(entryIds[0])})`,
    );
    const productShowcasesIndex = entryIds.indexOf(
      "design-labs-product-showcases--saa-s-analytics-dashboard",
    );
    const firstComponentIndex = entryIds.findIndex((id) => id.startsWith("components-"));
    assert.ok(productShowcasesIndex > 0, "Expected Product Showcases entry in index.json");
    assert.ok(
      firstComponentIndex > productShowcasesIndex,
      "Expected Design Labs to appear before Components in sorted sidebar order",
    );

    assert.ok(uniqueTitles.has("Getting Started/Welcome"));
    assert.ok(uniqueTitles.has("Getting Started/Configuration & CLI"));
    assert.ok(uniqueTitles.has("Getting Started/Architecture, Tokens & Presets"));
    assert.ok(uniqueTitles.has("Getting Started/Accessibility & Contrast"));
    assert.ok(uniqueTitles.has("Design Labs/Product Showcases"));
    assert.ok(uniqueTitles.has("Design Labs/Configuration Playground"));
    assert.ok(uniqueTitles.has("Design Labs/Brand Fidelity Benchmark"));
    assert.ok(uniqueTitles.has("Design Labs/Design Tokens & Contrast Matrix"));
    assert.ok(uniqueTitles.has("Design Labs/Motion Physics Lab"));
    assert.ok(uniqueTitles.has("Design Labs/Advanced Interactions Lab"));
    assert.ok(uniqueTitles.has("Design Labs/All 126 Components Gallery"));

    const componentTitles = [...uniqueTitles].filter((title) => title.startsWith("Components/"));
    assert.equal(
      componentTitles.length,
      126,
      `Expected 126 indexed component story titles, found ${componentTitles.length}`,
    );
  });
});
