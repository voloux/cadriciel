import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { ConfigController, configSchema, validPresets } from "@voloux/ui/config";

import { builderBrandThemes } from "../src/builder-config/constants/builder_brand_themes.ts";
import { configControlCatalog } from "../src/builder-config/constants/config_control_catalog.ts";
import { defaultBuilderConfig } from "../src/builder-config/constants/default_builder_config.ts";
import { BuilderConfigController } from "../src/builder-config/controllers/builder_config_controller.ts";

const testsDir = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(testsDir, "..");
const componentsDir = resolve(appRoot, "src", "components");
const uiComponentsDir = resolve(appRoot, "..", "..", "packages", "ui", "src", "components");

function slugToPascalCase(slug: string): string {
  return slug
    .split("-")
    .map((segment) =>
      segment.length > 0 ? `${segment[0]?.toUpperCase() ?? ""}${segment.slice(1)}` : "",
    )
    .join("");
}

function collectBuilderComponentSources(rootDir: string): string {
  const sources: string[] = [];
  for (const entry of readdirSync(rootDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) {
      continue;
    }
    const nestedComponentsDir = resolve(rootDir, entry.name, "components");
    if (!existsSync(nestedComponentsDir)) {
      continue;
    }
    for (const file of readdirSync(nestedComponentsDir, { withFileTypes: true })) {
      if (file.isFile() && file.name.endsWith(".tsx")) {
        sources.push(readFileSync(resolve(nestedComponentsDir, file.name), "utf8"));
      }
    }
  }
  return sources.join("\n");
}

await describe("@voloux/ui-builder complete 126-component and 100% config schema coverage", async () => {
  await it("imports and renders every single one of the 126 components in @voloux/ui", () => {
    const componentNames = readdirSync(uiComponentsDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => slugToPascalCase(entry.name))
      .toSorted();

    assert.equal(componentNames.length, 126);

    const builderComponentFiles = collectBuilderComponentSources(componentsDir);

    const missingRendered: string[] = [];
    const missingImported: string[] = [];

    for (const name of componentNames) {
      const renderPattern = new RegExp(`<${name}(?:[\\s/>]|<)`);
      const importPattern = new RegExp(`\\b${name}\\b`);
      if (!renderPattern.test(builderComponentFiles)) {
        missingRendered.push(name);
      }
      if (!importPattern.test(builderComponentFiles)) {
        missingImported.push(name);
      }
    }

    assert.deepEqual(
      missingRendered,
      [],
      `Expected every @voloux/ui component to be rendered in apps/ui-builder/src/components/*/components/*.tsx, missing: ${missingRendered.join(", ")}`,
    );
    assert.deepEqual(missingImported, []);
  });

  await it("exposes a left-panel control for 100% of editable configSchema leaf paths", () => {
    const schemaLeafPaths = BuilderConfigController.collectSchemaLeafPaths(configSchema)
      .filter((path) => path !== "$schema" && path !== "version")
      .toSorted();

    const catalogPaths = configControlCatalog.map((item) => item.path);
    const uniqueCatalogPaths = [...new Set(catalogPaths)].toSorted();

    assert.equal(
      catalogPaths.length,
      uniqueCatalogPaths.length,
      "Expected no duplicate paths in configControlCatalog",
    );

    const missingInCatalog = schemaLeafPaths.filter((path) => !uniqueCatalogPaths.includes(path));
    const unknownInCatalog = uniqueCatalogPaths.filter((path) => !schemaLeafPaths.includes(path));

    assert.deepEqual(
      missingInCatalog,
      [],
      `Missing config controls for schema paths: ${missingInCatalog.join(", ")}`,
    );
    assert.deepEqual(
      unknownInCatalog,
      [],
      `Unknown paths in configControlCatalog: ${unknownInCatalog.join(", ")}`,
    );
  });

  await it("round-trips all 16 presets and all curated brand themes (including Resklar) losslessly through JSON import/export", () => {
    assert.ok(builderBrandThemes.length >= 11);
    const resklarTheme = builderBrandThemes.find((theme) => theme.id === "resklar");
    assert.ok(resklarTheme !== undefined, 'Expected "resklar" in builderBrandThemes');
    assert.equal(resklarTheme.config.color?.borderStrong?.light, "#C7B8AC");
    assert.equal(resklarTheme.config.color.borderStrong.dark, "#5B5254");
    assert.equal(resklarTheme.config.surface?.elevation?.model, "hover-lift");
    assert.equal(resklarTheme.config.defaults?.input?.fill, "surface");

    for (const theme of builderBrandThemes) {
      const serialized = JSON.stringify(theme.config, undefined, 2);
      const imported = BuilderConfigController.parseImportedJson(serialized);
      assert.equal(
        imported.ok,
        true,
        `Brand theme "${theme.id}" failed import validation: ${imported.ok ? "" : imported.message}`,
      );
      assert.deepEqual(imported.config, theme.config);
    }

    for (const preset of validPresets) {
      const switched = BuilderConfigController.applyPreset(defaultBuilderConfig, preset);
      const switchedValidation = ConfigController.validate(switched);
      assert.equal(switchedValidation.ok, true, `Preset "${preset}" failed validation`);

      const resolved = ConfigController.resolve(switched);
      const materialized = BuilderConfigController.materializeFullConfig(
        resolved,
        switched.geometry.radiusBase,
      );
      const materializedValidation = ConfigController.validate(materialized);
      assert.equal(
        materializedValidation.ok,
        true,
        `Materialized full config for "${preset}" failed validation: ${JSON.stringify(materializedValidation.issues)}`,
      );

      const reResolved = ConfigController.resolve(materialized);
      assert.equal(reResolved.geometry.radiusBase, resolved.geometry.radiusBase);
      assert.equal(reResolved.geometry.radiusMultiplier, resolved.geometry.radiusMultiplier);
      assert.deepEqual(reResolved.surface, resolved.surface);
      assert.deepEqual(reResolved.motion, resolved.motion);
      assert.deepEqual(reResolved.interaction, resolved.interaction);
      assert.deepEqual(reResolved.layout, resolved.layout);
      assert.deepEqual(reResolved.icons, resolved.icons);
      assert.deepEqual(reResolved.defaults, resolved.defaults);
    }
  });

  await it("mutates, unsets, and preserves deep schema overrides including springs, scheme pairs, roles, and card tier", () => {
    let next = defaultBuilderConfig;
    next = BuilderConfigController.setPathValue(next, "color.brand.dark", "#FFFFFF");
    next = BuilderConfigController.setPathValue(next, "color.surface.dark", "#0A0A0A");
    next = BuilderConfigController.setPathValue(next, "color.surfaceRecessed.dark", "#111111");
    next = BuilderConfigController.setPathValue(next, "color.foreground.light", "#0F172A");
    next = BuilderConfigController.setPathValue(next, "color.border.dark", "#2E2E2E");
    next = BuilderConfigController.setPathValue(next, "color.borderStrong.light", "#C7B8AC");
    next = BuilderConfigController.setPathValue(next, "color.borderStrong.dark", "#5B5254");
    next = BuilderConfigController.setPathValue(next, "surface.elevation.model", "hover-lift");
    next = BuilderConfigController.setPathValue(next, "typographyScale.roles.heading", "serif");
    next = BuilderConfigController.setPathValue(
      next,
      "typographyScale.headingLetterSpacing",
      -0.025,
    );
    next = BuilderConfigController.setPathValue(next, "defaults.input.fill", "surface");
    next = BuilderConfigController.setPathValue(next, "defaults.card.tier", "recessed");
    next = BuilderConfigController.setPathValue(next, "motion.springs.micro.stiffness", 520);

    assert.equal(BuilderConfigController.getPathValue(next, "color.brand.dark"), "#FFFFFF");
    assert.equal(BuilderConfigController.getPathValue(next, "color.surface.dark"), "#0A0A0A");
    assert.equal(
      BuilderConfigController.getPathValue(next, "color.surfaceRecessed.dark"),
      "#111111",
    );
    assert.equal(BuilderConfigController.getPathValue(next, "color.foreground.light"), "#0F172A");
    assert.equal(BuilderConfigController.getPathValue(next, "color.border.dark"), "#2E2E2E");
    assert.equal(BuilderConfigController.getPathValue(next, "color.borderStrong.light"), "#C7B8AC");
    assert.equal(BuilderConfigController.getPathValue(next, "color.borderStrong.dark"), "#5B5254");
    assert.equal(
      BuilderConfigController.getPathValue(next, "surface.elevation.model"),
      "hover-lift",
    );
    assert.equal(
      BuilderConfigController.getPathValue(next, "typographyScale.roles.heading"),
      "serif",
    );
    assert.equal(
      BuilderConfigController.getPathValue(next, "typographyScale.headingLetterSpacing"),
      -0.025,
    );
    assert.equal(BuilderConfigController.getPathValue(next, "defaults.input.fill"), "surface");
    assert.equal(BuilderConfigController.getPathValue(next, "defaults.card.tier"), "recessed");
    assert.equal(BuilderConfigController.getPathValue(next, "motion.springs.micro.stiffness"), 520);

    const validation = ConfigController.validate(next);
    assert.equal(
      validation.ok,
      true,
      `Expected mutated config to be valid, got: ${JSON.stringify(validation.issues)}`,
    );

    const imported = BuilderConfigController.parseImportedJson(JSON.stringify(next));
    assert.equal(imported.ok, true);
    assert.deepEqual(imported.config, next);

    const clearedTier = BuilderConfigController.unsetPathValue(next, "defaults.card.tier");
    assert.equal(
      BuilderConfigController.getPathValue(clearedTier, "defaults.card.tier"),
      undefined,
    );
    const clearedDefaults = BuilderConfigController.unsetPathValue(
      clearedTier,
      "defaults.input.fill",
    );
    assert.equal(
      BuilderConfigController.getPathValue(clearedDefaults, "defaults.input.fill"),
      undefined,
    );
    assert.equal(clearedDefaults.defaults, undefined);
  });

  await it("rejects malformed JSON and invalid Voloux configs with JSON Pointer issues", () => {
    const malformed = BuilderConfigController.parseImportedJson("{ not valid json");
    assert.equal(malformed.ok, false);

    const unknownKey = BuilderConfigController.parseImportedJson(
      JSON.stringify({ ...defaultBuilderConfig, unknownExtraAxis: true }),
    );
    assert.equal(unknownKey.ok, false);
    assert.ok(unknownKey.issues.length > 0);
    assert.ok(unknownKey.issues.some((issue) => issue.path.includes("unknownExtraAxis")));

    const outOfRange = BuilderConfigController.parseImportedJson(
      JSON.stringify({
        ...defaultBuilderConfig,
        typography: { ...defaultBuilderConfig.typography, baseSize: 99 },
      }),
    );
    assert.equal(outOfRange.ok, false);
    assert.ok(outOfRange.issues.some((issue) => issue.path.includes("baseSize")));
  });
});
